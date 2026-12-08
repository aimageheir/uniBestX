/**
 * openapi-ts-request 生成代码 → 项目网络层配置的改写器
 *
 * 生成器模板（node_modules/openapi-ts-request/templates/serviceController.njk）产出的是
 * 浏览器 / Node 世界里的普通 TS：
 *
 *   export function foo({ body, options }: {
 *     body: API.Xxx;
 *     options?: OpenApiRequestOptions;
 *   }) {
 *     return request<API.Yyy>('/path', {
 *       method: 'POST',
 *       headers: { 'Content-Type': 'application/json' },
 *       data: body,
 *       ...(options || {}),
 *     });
 *   }
 *
 * 生成器默认使用内联对象类型与展开配置；这里将其收敛到项目统一适配函数。
 *
 * 本模块把它改写成：
 *
 *   export type FooRequestParams = {
 *     body: API.Xxx;
 *     options?: OpenApiRequestOptions;
 *   };
 *
 *   export function foo(requestParams: FooRequestParams) {
 *     return request<API.Yyy>('/path', buildBodyRequestConfig('POST', requestParams.body, requestParams.options));
 *   }
 *
 * 调用方写法不变（仍然是 `foo({ body })`），`buildBodyRequestConfig` 见 src/http/openapi.ts。
 * 遇到本改写器还不认识的生成形态（query 参数 / 文件上传 / 路径变量）会直接抛错，
 * 让生成流程显式失败，而不是悄悄产出编译不过的 .ts。
 */

const SIGNATURE_RE = /^export function (\w+)\(\{$/;
const TYPE_OPEN_RE = /^\}: \{$/;
const TYPE_CLOSE_RE = /^\}\) \{$/;

/**
 * 读取「return request...」调用块里用到的关键信息
 * @param {string} bodyText 函数体文本
 * @param {string} functionName 函数名（仅用于报错定位）
 */
function parseRequestCall(bodyText, functionName) {
  const callMatch = /return\s+request(<[^>]*>)?\(/.exec(bodyText);
  if (!callMatch) {
    throw new Error(`[openapi-ts-transform] ${functionName}: 找不到 return request(...) 调用，生成模板可能已变更`);
  }

  const generics = callMatch[1] || '';

  if (/\bparams:\s*\{/.test(bodyText)) {
    throw new Error(`[openapi-ts-transform] ${functionName}: 暂不支持带 query 参数的生成形态，请先扩展改写器`);
  }
  if (/\bdata:\s*formData\b/.test(bodyText)) {
    throw new Error(`[openapi-ts-transform] ${functionName}: 暂不支持文件上传（FormData）的生成形态，请先扩展改写器`);
  }

  const methodMatch = /method:\s*'([A-Za-z]+)'/.exec(bodyText);
  const dataMatch = /data:\s*(\w+)/.exec(bodyText);
  if (!methodMatch || !dataMatch) {
    throw new Error(`[openapi-ts-transform] ${functionName}: 无法解析 method / data，生成模板可能已变更`);
  }

  // 路径可能是普通字符串，也可能是带 ${} 的模板字符串（路径变量）
  const pathMatch = /return\s+request(?:<[^>]*>)?\(\s*(?:'([^']*)'|`([^`]*)`)/.exec(bodyText);
  if (!pathMatch) {
    throw new Error(`[openapi-ts-transform] ${functionName}: 无法解析请求路径`);
  }
  if (pathMatch[2] !== undefined) {
    throw new Error(`[openapi-ts-transform] ${functionName}: 暂不支持路径变量（模板字符串）的生成形态，请先扩展改写器`);
  }

  const contentTypeMatch = /'Content-Type':\s*'([^']+)'/.exec(bodyText);

  return {
    generics,
    method: methodMatch[1],
    dataName: dataMatch[1],
    path: pathMatch[1],
    contentType: contentTypeMatch ? contentTypeMatch[1] : 'application/json'
  };
}

/**
 * 把一段 openapi-ts-request 生成的服务代码改写成项目网络层格式
 * @param {string} content 生成文件的文本内容
 * @returns {string}
 */
export function transformGeneratedServiceCode(content) {
  const lines = content.split('\n');
  const out = [];
  let transformed = false;
  let i = 0;

  while (i < lines.length) {
    const signatureMatch = SIGNATURE_RE.exec(lines[i]);
    if (!signatureMatch) {
      out.push(lines[i]);
      i++;
      continue;
    }

    const functionName = signatureMatch[1];

    // 参数解构列表
    let cursor = i + 1;
    const destructured = [];
    while (cursor < lines.length && !TYPE_OPEN_RE.test(lines[cursor])) {
      const item = lines[cursor].replace(/,$/, '').trim();
      if (item.length > 0) {
        destructured.push(item);
      }
      cursor++;
    }
    if (cursor >= lines.length) {
      throw new Error(`[openapi-ts-transform] ${functionName}: 找不到参数类型块起始行`);
    }

    // 参数类型块
    const typeStart = cursor + 1;
    cursor = typeStart;
    while (cursor < lines.length && !TYPE_CLOSE_RE.test(lines[cursor])) {
      cursor++;
    }
    if (cursor >= lines.length) {
      throw new Error(`[openapi-ts-transform] ${functionName}: 找不到参数类型块结束行`);
    }
    const typeLines = lines.slice(typeStart, cursor);

    // 函数体
    const bodyStart = cursor + 1;
    cursor = bodyStart;
    while (cursor < lines.length && lines[cursor] !== '}') {
      cursor++;
    }
    if (cursor >= lines.length) {
      throw new Error(`[openapi-ts-transform] ${functionName}: 找不到函数体结束行`);
    }
    const bodyText = lines.slice(bodyStart, cursor).join('\n');

    const unsupported = destructured.filter(name => name !== 'body' && name !== 'options');
    if (unsupported.length > 0) {
      throw new Error(
        `[openapi-ts-transform] ${functionName}: 暂不支持参数 ${unsupported.join(', ')}，请先扩展改写器`
      );
    }

    const call = parseRequestCall(bodyText, functionName);
    if (call.dataName !== 'body') {
      throw new Error(`[openapi-ts-transform] ${functionName}: data 期望引用 body，实际是 ${call.dataName}`);
    }

    const configArgs = [`'${call.method}'`, 'requestParams.body', 'requestParams.options'];
    if (call.contentType !== 'application/json') {
      configArgs.push(`'${call.contentType}'`);
    }

    // 类型别名用 PascalCase，与 types.ts 里的契约类型保持一致
    const requestParamsTypeName = `${functionName.charAt(0).toUpperCase()}${functionName.slice(1)}RequestParams`;

    out.push(`export type ${requestParamsTypeName} = {`);
    out.push(...typeLines);
    out.push('};');
    out.push('');
    out.push(`export function ${functionName}(requestParams: ${requestParamsTypeName}) {`);
    out.push(`  return request${call.generics}(`);
    out.push(`    '${call.path}',`);
    out.push(`    buildBodyRequestConfig(${configArgs.join(', ')})`);
    out.push('  );');
    out.push('}');

    transformed = true;
    i = cursor + 1;
  }

  if (!transformed) {
    return content;
  }

  let result = out.join('\n');

  // 补上 buildBodyRequestConfig 的具名导入（同一符号只在一处导入，重复执行安全）
  result = result.replace(
    /^(import \{[^}]*\} from '@\/src\/http\/openapi\.ts';)$/m,
    line => (line.includes('buildBodyRequestConfig') ? line : line.replace(' }', ', buildBodyRequestConfig }'))
  );

  return result;
}

/* eslint-disable */
// @ts-ignore
import { request, buildBodyRequestConfig } from '@/src/http/openapi.ts';
import type { OpenApiRequestOptions } from '@/src/http/openapi.ts';

import * as API from './types.ts';

/** 晨间记录 POST /gateway/morningCheckReport/page */
export type MorningCheckReportPageUsingPostRequestParams = {
  body: API.MorningCheckReportPageUsingPostBody;
  options?: OpenApiRequestOptions;
};

export function morningCheckReportPageUsingPost(requestParams: MorningCheckReportPageUsingPostRequestParams) {
  return request<API.MorningCheckReportPageUsingPostResponse>(
    '/gateway/morningCheckReport/page',
    buildBodyRequestConfig('POST', requestParams.body, requestParams.options)
  );
}

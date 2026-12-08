/* eslint-disable */
// @ts-ignore
import { request, buildBodyRequestConfig } from '@/src/http/openapi.ts';
import type { OpenApiRequestOptions } from '@/src/http/openapi.ts';

import * as API from './types.ts';

/** 卫生巡查记录 POST /gateway/hygienePatrolReport/page */
export type HygienePatrolReportPageUsingPostRequestParams = {
  body: API.HygienePatrolReportPageUsingPostBody;
  options?: OpenApiRequestOptions;
};

export function hygienePatrolReportPageUsingPost(requestParams: HygienePatrolReportPageUsingPostRequestParams) {
  return request<API.HygienePatrolReportPageUsingPostResponse>(
    '/gateway/hygienePatrolReport/page',
    buildBodyRequestConfig('POST', requestParams.body, requestParams.options)
  );
}

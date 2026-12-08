/* eslint-disable */
// @ts-ignore
import { request, buildBodyRequestConfig } from '@/src/http/openapi.ts';
import type { OpenApiRequestOptions } from '@/src/http/openapi.ts';

import * as API from './types.ts';

/** 专间消毒记录报表 POST /gateway/roomDisinfectionReport/page */
export type RoomDisinfectionReportPageUsingPostRequestParams = {
  body: API.RoomDisinfectionReportPageUsingPostBody;
  options?: OpenApiRequestOptions;
};

export function roomDisinfectionReportPageUsingPost(requestParams: RoomDisinfectionReportPageUsingPostRequestParams) {
  return request<API.RoomDisinfectionReportPageUsingPostResponse>(
    '/gateway/roomDisinfectionReport/page',
    buildBodyRequestConfig('POST', requestParams.body, requestParams.options)
  );
}

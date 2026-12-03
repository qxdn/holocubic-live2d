/**
 * 五位数字字符串：第 1 位大类，第 2–3 位细类，第 4–5 位序号。
 * 大类约定：1 已知业务，2 外部错误，3 系统报错，4 未知。
 */
export interface ErrorCode {
  readonly code: string
  readonly desc: string
}

/** desc 会作为响应 message 返回客户端。 */
function defineErrorCode(code: string, desc: string): ErrorCode {
  return Object.freeze({ code, desc })
}

/** 通用错误码。各业务模块可按 ErrorCode 接口扩展自己的错误码。 */
export const ErrorCodes = {
  ILLEGAL_PARAM: defineErrorCode('10001', '请求参数不合法'),
  // 1：已知业务；01：Live2D；01：模型不存在。
  LIVE2D_MODEL_NOT_FOUND: defineErrorCode('10101', 'Live2D 模型不存在'),
  SPEECH_PROTOCOL_INVALID: defineErrorCode('10201', '语音识别协议错误'),
  AGENT_ASR_NOT_CONFIGURED: defineErrorCode('10202', 'Agent 未配置语音识别'),
  SPEECH_QUEUE_FULL: defineErrorCode('10203', '语音识别队列已满'),
  CHARACTER_TTS_NOT_CONFIGURED: defineErrorCode('10204', '角色未配置语音合成'),
  TTS_CANCELED: defineErrorCode('10205', '语音合成已取消'),
  AGENT_NOT_FOUND: defineErrorCode('10301', 'Agent 不存在'),
  CHAT_SESSION_NOT_FOUND: defineErrorCode('10401', '会话不存在'),
  // 2：外部错误；01：服务提供方；01：获取模型列表失败。
  PROVIDER_MODELS_FETCH_FAILED: defineErrorCode('20101', '获取模型列表失败'),
  SPEECH_PROVIDER_FAILED: defineErrorCode('20201', '语音识别服务失败'),
  SPEECH_TIMEOUT: defineErrorCode('20202', '语音识别服务超时'),
  TTS_PROVIDER_FAILED: defineErrorCode('20203', '语音合成服务失败'),
  TTS_TIMEOUT: defineErrorCode('20204', '语音合成服务超时'),
  // 3：系统报错；01：工具配置。
  TOOL_SERVER_EXECUTOR_MISSING: defineErrorCode(
    '30104',
    '服务端工具缺少执行方法',
  ),
  // 3：系统报错；02：数据库配置；01：不支持的数据库类型。
  DATABASE_TYPE_UNSUPPORTED: defineErrorCode('30201', '不支持的数据库类型'),
  LOCK_ERROR: defineErrorCode('30202', '锁获取失败'),
  CHAT_SESSION_UPDATE_FAILED: defineErrorCode('30203', '会话更新失败'),
  MESSAGE_QUERY_NOT_IMPLEMENTED: defineErrorCode('30204', '尚未接入消息查询'),
  CHAT_SESSION_INSERT_FAILED: defineErrorCode('30205', '会话创建失败'),
  CHAT_MESSAGE_SAVE_FAILED: defineErrorCode('30206', '消息保存失败'),
  CHAT_MESSAGE_UPDATE_FAILED: defineErrorCode('30207', '消息更新失败'),
  CHAT_SESSION_DELETE_FAILED: defineErrorCode('30208', '会话删除失败'),
  CHAT_MESSAGE_DELETE_FAILED: defineErrorCode('30209', '消息删除失败'),
  SPEECH_PROVIDER_NOT_FOUND: defineErrorCode('30301', '语音识别供应商未配置'),
  SPEECH_PROVIDER_CONFIG_INVALID: defineErrorCode(
    '30302',
    '语音识别供应商配置无效',
  ),
  TTS_PROVIDER_NOT_FOUND: defineErrorCode('30303', '语音合成供应商未配置'),
  TTS_PROVIDER_CONFIG_INVALID: defineErrorCode(
    '30304',
    '语音合成供应商配置无效',
  ),
  MODEL_PROVIDER_API_KEY_MISSING: defineErrorCode(
    '30401',
    '模型服务供应商缺少 API Key',
  ),
  // 4：未知错误；00：通用；01：未知错误。
  UNKNOWN_ERROR: defineErrorCode('40001', '未知错误'),
} as const satisfies Record<string, ErrorCode>

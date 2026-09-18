const TOSS_MESSENGER_BASE_URL = 'https://apps-in-toss-api.toss.im';

export interface TossMessageChannelDetail {
  contentId: string;
  reachedFailReason?: string;
}

export interface TossMessageResultDetail {
  sentPush: TossMessageChannelDetail[];
  sentInbox: TossMessageChannelDetail[];
  sentSms: TossMessageChannelDetail[];
  sentAlimtalk: TossMessageChannelDetail[];
  sentFriendtalk: TossMessageChannelDetail[];
}

export interface TossMessageSuccessResponse {
  resultType: 'SUCCESS';
  success: {
    msgCount: number;
    sentPushCount: number;
    sentInboxCount: number;
    sentSmsCount: number;
    sentAlimtalkCount: number;
    sentFriendtalkCount: number;
    detail: TossMessageResultDetail;
    fail: TossMessageResultDetail;
  };
}

export interface TossMessageFailResponse {
  resultType: 'FAIL';
  error: {
    errorCode: string;
    reason: string;
  };
}

export type TossMessageResponse = TossMessageSuccessResponse | TossMessageFailResponse;

/**
 * 1. 테스트 메시지 발송하기
 * 콘솔에서 기능성 캠페인을 생성하고 문구 검수 승인을 받은 뒤, 실제 배포 전에 번들이 정상 동작하는지 확인할 때 사용해요.
 */
export async function sendTossTestMessage(params: {
  userKey: string;
  templateSetCode: string;
  deploymentId: string;
  context: Record<string, string>;
}): Promise<TossMessageResponse> {
  const { userKey, templateSetCode, deploymentId, context } = params;

  try {
    const res = await fetch(`${TOSS_MESSENGER_BASE_URL}/api-partner/v1/apps-in-toss/messenger/send-test-message`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-toss-user-key': userKey,
      },
      body: JSON.stringify({
        templateSetCode,
        deploymentId,
        context,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      try {
        return JSON.parse(errText) as TossMessageFailResponse;
      } catch {
        return {
          resultType: 'FAIL',
          error: {
            errorCode: `HTTP_${res.status}`,
            reason: errText || '요청에 실패했습니다.',
          },
        };
      }
    }

    return (await res.json()) as TossMessageSuccessResponse;
  } catch (error) {
    return {
      resultType: 'FAIL',
      error: {
        errorCode: 'CLIENT_ERROR',
        reason: error instanceof Error ? error.message : String(error),
      },
    };
  }
}

/**
 * 2. 메시지 발송하기
 * 특정 사용자 1명에게 기능성 메시지를 발송해요.
 * 문구 검수 승인 후 파트너사 서버에서 원하는 시점에 직접 호출할 수 있어요.
 */
export async function sendTossMessage(params: {
  userKey: string;
  templateSetCode: string;
  context: Record<string, string>;
}): Promise<TossMessageResponse> {
  const { userKey, templateSetCode, context } = params;

  try {
    const res = await fetch(`${TOSS_MESSENGER_BASE_URL}/api-partner/v1/apps-in-toss/messenger/send-message`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-toss-user-key': userKey,
      },
      body: JSON.stringify({
        templateSetCode,
        context,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      try {
        return JSON.parse(errText) as TossMessageFailResponse;
      } catch {
        return {
          resultType: 'FAIL',
          error: {
            errorCode: `HTTP_${res.status}`,
            reason: errText || '요청에 실패했습니다.',
          },
        };
      }
    }

    return (await res.json()) as TossMessageSuccessResponse;
  } catch (error) {
    return {
      resultType: 'FAIL',
      error: {
        errorCode: 'CLIENT_ERROR',
        reason: error instanceof Error ? error.message : String(error),
      },
    };
  }
}

export interface TossBulkMessageItem {
  userKey: number;
  context: Record<string, string>;
}

/**
 * 3. 대량 메시지 발송하기
 * 여러 사용자에게 동일한 기능성 메시지 템플릿으로 한 번에 발송해요.
 * 50건 이상의 발송에 사용하며, 한 번 요청 시 최대 2,500건까지 발송할 수 있어요.
 */
export async function sendTossBulkMessage(params: {
  templateSetCode: string;
  contextList: TossBulkMessageItem[];
}): Promise<TossMessageResponse> {
  const { templateSetCode, contextList } = params;

  try {
    const res = await fetch(`${TOSS_MESSENGER_BASE_URL}/api-partner/v1/apps-in-toss/messenger/send-bulk-message`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        templateSetCode,
        contextList,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      try {
        return JSON.parse(errText) as TossMessageFailResponse;
      } catch {
        return {
          resultType: 'FAIL',
          error: {
            errorCode: `HTTP_${res.status}`,
            reason: errText || '요청에 실패했습니다.',
          },
        };
      }
    }

    return (await res.json()) as TossMessageSuccessResponse;
  } catch (error) {
    return {
      resultType: 'FAIL',
      error: {
        errorCode: 'CLIENT_ERROR',
        reason: error instanceof Error ? error.message : String(error),
      },
    };
  }
}

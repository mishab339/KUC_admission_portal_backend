export const QUEUE_NAMES = {
  ALLOTMENT_QUEUE: 'allotment',
  NOTIFICATION: 'notification',
  GENERAL_RANK_LIST_GENERATION_QUEUE: 'general-rank-list-generation',
  CATEGORY_RANK_LIST_GENERATION_QUEUE: 'category-rank-list-generation',
} as const;

export const JOB_NAMES = {
  ALLOTMENT: {
    DISPATCH: 'dispatch-allotment-batches',
    EXECUTE_BATCH: 'execute-allotment-batch',
    FINALIZE: 'finalize-allotment',
  },
  NOTIFICATION: {
    SEND_EMAIL: 'send-email',
    SEND_SMS: 'send-sms',
  },
} as const;

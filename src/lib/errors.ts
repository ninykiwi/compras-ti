export class AppError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

// Cada erro de negócio é definido só aqui. Uso: throw errors.requestNotFound()
export const errors = {
  validation: (message: string) => new AppError('VALIDATION_ERROR', message, 400),
  notRequester: () => new AppError('NOT_REQUESTER', 'Só quem criou a solicitação pode fazer isso.', 403),
  roleNotAllowed: () => new AppError('ROLE_NOT_ALLOWED', 'Seu papel não decide esta faixa de valor.', 403),
  selfApproval: () => new AppError('SELF_APPROVAL', 'Você não pode decidir a própria solicitação.', 403),
  costCenterNotFound: () => new AppError('COST_CENTER_NOT_FOUND', 'Centro de custo não encontrado.', 404),
  requestNotFound: () => new AppError('REQUEST_NOT_FOUND', 'Solicitação não encontrada.', 404),
  invalidState: () => new AppError('INVALID_STATE', 'O status atual não permite esta ação.', 409),
  noApprovalRule: () => new AppError('NO_APPROVAL_RULE', 'Nenhuma regra de aprovação cobre este valor.', 409),
  insufficientBudget: () => new AppError('INSUFFICIENT_BUDGET', 'Saldo insuficiente no centro de custo.', 409),
};

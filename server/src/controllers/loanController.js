import { createLoanSchema, listLoansQuerySchema } from '../validators/loanValidator.js';
import { createLoan, listLoans, returnLoan } from '../services/loanService.js';

export async function list(req, res) {
  const query = listLoansQuerySchema.parse(req.query);
  const result = await listLoans(req.user.id, query);
  res.status(200).json(result);
}

export async function create(req, res) {
  const input = createLoanSchema.parse(req.body ?? {});
  const loan = await createLoan(req.user.id, input);
  res.status(201).json({ loan });
}

export async function markReturned(req, res) {
  const loan = await returnLoan(req.user.id, req.params.id);
  res.status(200).json({ loan });
}

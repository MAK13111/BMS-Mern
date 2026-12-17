import { z } from 'zod';

export const listBorrowQuerySchema = z.object({
  type: z.enum(['RECEIVABLE', 'PAYABLE']).default('RECEIVABLE'),
  status: z.enum(['Paid', 'Partial', 'Pending', 'Overdue', '']).optional().default(''),
  search: z.string().trim().max(120).optional().default(''),
  startDate: z.string().trim().optional().default(''),
  endDate: z.string().trim().optional().default(''),
});

export const recordPaymentSchema = z.object({
  amountPaise: z.number().int().positive(),
  paymentDate: z.coerce.date().optional(),
  paymentMode: z.enum(['Cash', 'UPI', 'Bank', 'Card', 'Online', 'Other']).default('Cash'),
  referenceNumber: z.string().trim().max(80).optional().default(''),
  notes: z.string().trim().max(300).optional().default(''),
});

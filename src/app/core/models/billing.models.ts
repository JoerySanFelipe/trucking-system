export type BillingBatchStatus = 
  | 'DRAFT' 
  | 'BILLED'          // Sent to Client
  | 'RECEIVED'        // Client Acknowledged Received
  | 'PAID'            // Payment Received in full
  | 'SHORT_PAID'      // Discrepancy / Partial Payment
  | 'SUBMITTED';      // Backwards compatibility alias for BILLED

export interface BillingBatch {
  id: string;
  billingNumber: string;               // e.g. "111", "101_B", "EXH-111"
  client: string;                      // "Cargill Philippines, Inc - Pulilan Plant"
  customerAddress?: string;            // "Bo. Dampol 1st, Pulilan, Bulacan"
  customerTin?: string;                // "TIN No: 000-110-659-006"
  billingPeriod: string;
  creationDate: string;                // Billing Date (YYYY-MM-DD)
  sentDate?: string;                   // Date sent to client (when status -> BILLED)
  receivedDate?: string;               // Date client acknowledged (when status -> RECEIVED)
  paidDate?: string;                   // Date payment check received (when status -> PAID)
  tripIds: string[];
  totalWeight: number;                 // Sum of tons
  totalBags?: number;                  // Sum of bags
  grossFreight: number;                // Sum of base freight charges
  totalReroute?: number;               // Sum of re-route charges (₱3,600 / trip)
  totalOtherCharges?: number;          // Demurrage, tukod, adjustments
  totalPayable?: number;               // Total Payable Amount (PHP)
  terms?: string;                      // e.g. "30 days"
  isExhibit?: boolean;                 // true if Exhibit Billing
  exhibitReferenceBatchId?: string;    // ID of parent batch if exhibit
  status: BillingBatchStatus;
  remarks?: string;
  submittedBy?: string;
  reviewedBy?: string;
}

export type PaymentStatus = 'UNPAID' | 'PAID' | 'UNDERPAID';
export type PaymentRecordStatus = 'PENDING' | 'CONFIRMED';

export interface PaymentRecord {
  id: string;
  billingBatchId: string;
  amountReceived: number;
  paymentDate: string;
  paymentMethod: string;
  referenceCode?: string;              // Check # or Wire Ref #
  receiptImageUrl?: string;
  status: PaymentRecordStatus;
}

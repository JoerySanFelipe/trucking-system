import { Injectable, signal, computed, inject } from '@angular/core';
import { BillingBatch, BillingBatchStatus, PaymentRecord, PaymentStatus } from '../../models/billing.models';
import { Trip, TripDispatch } from '../../models/tms.models';
import { FirestoreAdapterService } from '../../infrastructure/firebase/firestore-adapter.service';
import { DispatchStore } from './dispatch.store';

@Injectable({
  providedIn: 'root'
})
export class BillingStore {
  private firestore = inject(FirestoreAdapterService);
  private dispatchStore = inject(DispatchStore);

  // State Signals
  readonly batches = signal<BillingBatch[]>([]);
  readonly payments = signal<PaymentRecord[]>([]);

  // Loading State Signals
  readonly isLoadingBatches = signal<boolean>(true);
  readonly isLoadingPayments = signal<boolean>(true);
  readonly isLoading = computed(() => this.isLoadingBatches() || this.isLoadingPayments());

  // Computed Views for Complete Lifecycle
  readonly activeBatches = computed(() => 
    this.batches().filter(b => b.status !== 'PAID')
  );

  readonly draftBatches = computed(() => 
    this.batches().filter(b => b.status === 'DRAFT')
  );

  readonly billedBatches = computed(() => 
    this.batches().filter(b => b.status === 'BILLED' || b.status === 'SUBMITTED')
  );

  readonly receivedBatches = computed(() => 
    this.batches().filter(b => b.status === 'RECEIVED')
  );

  readonly paidBatches = computed(() => 
    this.batches().filter(b => b.status === 'PAID')
  );

  readonly exhibitBatches = computed(() => 
    this.batches().filter(b => b.isExhibit === true)
  );

  // Backwards compatible getter
  readonly submittedBatches = computed(() => 
    this.batches().filter(b => b.status === 'BILLED' || b.status === 'SUBMITTED' || b.status === 'RECEIVED' || b.status === 'PAID')
  );

  // O(1) Indexing: Trip IDs currently enclosed in active (BILLED, RECEIVED, SHORT_PAID) billing batches
  readonly activeBatchTripIds = computed(() => {
    const set = new Set<string>();
    for (const b of this.batches()) {
      if ((b.status === 'BILLED' || b.status === 'SUBMITTED' || b.status === 'RECEIVED' || b.status === 'SHORT_PAID' || b.status === 'DRAFT') && Array.isArray(b.tripIds)) {
        for (const id of b.tripIds) {
          set.add(id);
        }
      }
    }
    return set;
  });

  isTripInActiveBilling(tripId: string): boolean {
    return this.activeBatchTripIds().has(tripId);
  }

  // O(1) Indexing: Map batchId -> Confirmed Total Amount Paid
  readonly paymentsMap = computed(() => {
    const map = new Map<string, number>();
    for (const p of this.payments()) {
      if (p.status === 'CONFIRMED') {
        map.set(p.billingBatchId, (map.get(p.billingBatchId) || 0) + p.amountReceived);
      }
    }
    return map;
  });

  constructor() {
    this.initPersistence();
  }

  private initPersistence() {
    // 1. Connect Firestore Live Sync for Billing Batches
    this.firestore.observeCollection<BillingBatch>('billingBatches', cloudBatches => {
      this.batches.set(cloudBatches || []);
      this.isLoadingBatches.set(false);
    }, () => {
      this.isLoadingBatches.set(false);
    });

    // 2. Connect Firestore Live Sync for Payments
    this.firestore.observeCollection<PaymentRecord>('payments', cloudPayments => {
      this.payments.set(cloudPayments || []);
      this.isLoadingPayments.set(false);
    }, () => {
      this.isLoadingPayments.set(false);
    });
  }

  getAmountPaid(batchId: string): number {
    return this.paymentsMap().get(batchId) || 0;
  }

  getBalanceDue(batch: BillingBatch): number {
    const paid = this.getAmountPaid(batch.id);
    const target = batch.totalPayable ?? batch.grossFreight ?? 0;
    return Math.max(target - paid, 0);
  }

  getPaymentStatus(batch: BillingBatch): PaymentStatus {
    const paid = this.getAmountPaid(batch.id);
    const target = batch.totalPayable ?? batch.grossFreight ?? 0;
    if (paid <= 0) return 'UNPAID';
    if (paid >= target) return 'PAID';
    return 'UNDERPAID';
  }

  getBatchById(id: string): BillingBatch | undefined {
    return this.batches().find(b => b.id === id);
  }

  async createBatch(options: {
    trips: (Trip | TripDispatch)[];
    billingNumber?: string;
    client?: string;
    customerAddress?: string;
    customerTin?: string;
    billingPeriod?: string;
    creationDate?: string;
    terms?: string;
    remarks?: string;
    status?: BillingBatchStatus;
    isExhibit?: boolean;
    exhibitReferenceBatchId?: string;
  }): Promise<BillingBatch> {
    const trips = options.trips;
    const totalWeight = trips.reduce((sum, t) => sum + Number((t as any).tonnage ?? (t as any).cargo?.tonnage ?? (t as any).weightTons ?? 0), 0);
    const totalBags = trips.reduce((sum, t) => sum + Number((t as any).bagCount ?? (t as any).cargo?.bagCount ?? 0), 0);
    const grossFreight = trips.reduce((sum, t) => sum + Number((t as any).totalFreightCharge ?? (t as any).freightRevenue ?? 0), 0);
    const totalReroute = trips.reduce((sum, t) => {
      const isReroute = (t as any).rerouteFeeApplied === true;
      const fee = Number((t as any).rerouteFee ?? (t as any).pricing?.rerouteFee ?? 0);
      return sum + (isReroute ? 3600 : fee);
    }, 0);
    const totalOther = trips.reduce((sum, t) => sum + Number((t as any).extraFees ?? (t as any).pricing?.extraFees ?? 0), 0);
    const totalPayable = grossFreight + totalReroute + totalOther;

    const billingNumber = (options.billingNumber || '').trim() || `${options.isExhibit ? 'EXH-' : ''}${this.batches().length + 101}`;
    const creationDate = options.creationDate || new Date().toISOString().split('T')[0];
    const client = options.client || 'Cargill Philippines, Inc - Pulilan Plant';
    const initialStatus = options.status || 'BILLED';

    const newBatch: BillingBatch = {
      id: 'batch-' + Date.now(),
      billingNumber,
      client,
      customerAddress: options.customerAddress || 'Bo. Dampol 1st, Pulilan, Bulacan',
      customerTin: options.customerTin || 'TIN No: 000-110-659-006',
      billingPeriod: options.billingPeriod || creationDate,
      creationDate,
      sentDate: creationDate,
      tripIds: trips.map(t => t.id),
      totalWeight,
      totalBags,
      grossFreight,
      totalReroute,
      totalOtherCharges: totalOther,
      totalPayable,
      terms: options.terms || '30 days',
      isExhibit: options.isExhibit ?? false,
      exhibitReferenceBatchId: options.exhibitReferenceBatchId,
      status: initialStatus,
      remarks: options.remarks
    };

    // Optimistic UI Update
    this.batches.update(list => [newBatch, ...list]);

    // Cloud Persistence
    await this.firestore.saveDocument('billingBatches', newBatch.id, newBatch);

    // Sync trips' billingStatus directly to BILLED
    const tripBillingStatus = 'BILLED';
    for (const trip of trips) {
      await this.dispatchStore.updateTrip(trip.id, { 
        billingStatus: tripBillingStatus as any,
        billingBatchId: newBatch.id
      });
    }

    return newBatch;
  }

  async deleteBatch(batchId: string): Promise<void> {
    return this.deleteDraftBatch(batchId);
  }

  async createDraftBatch(trips: TripDispatch[], client: string, billingPeriod: string): Promise<BillingBatch> {
    return this.createBatch({
      trips,
      client,
      billingPeriod,
      status: 'DRAFT'
    });
  }

  async markAsBilled(batchId: string, sentDate?: string): Promise<void> {
    const date = sentDate || new Date().toISOString().split('T')[0];
    const batch = this.getBatchById(batchId);
    
    this.batches.update(list => 
      list.map(b => b.id === batchId ? { ...b, status: 'BILLED', sentDate: date } : b)
    );
    await this.firestore.updateDocument('billingBatches', batchId, { status: 'BILLED', sentDate: date });

    if (batch && Array.isArray(batch.tripIds)) {
      for (const tripId of batch.tripIds) {
        await this.dispatchStore.updateTrip(tripId, { billingStatus: 'BILLED' });
      }
    }
  }

  async markAsReceived(batchId: string, receivedDate?: string): Promise<void> {
    const date = receivedDate || new Date().toISOString().split('T')[0];
    const batch = this.getBatchById(batchId);

    this.batches.update(list => 
      list.map(b => b.id === batchId ? { ...b, status: 'RECEIVED', receivedDate: date } : b)
    );
    await this.firestore.updateDocument('billingBatches', batchId, { status: 'RECEIVED', receivedDate: date });

    if (batch && Array.isArray(batch.tripIds)) {
      for (const tripId of batch.tripIds) {
        await this.dispatchStore.updateTrip(tripId, { billingStatus: 'RECEIVED' });
      }
    }
  }

  async markAsPaid(batchId: string, paymentData?: { 
    amountReceived: number; 
    paymentDate?: string; 
    paymentMethod?: string; 
    referenceCode?: string; 
  }): Promise<void> {
    const batch = this.getBatchById(batchId);
    if (!batch) return;

    const date = paymentData?.paymentDate || new Date().toISOString().split('T')[0];
    const amount = paymentData?.amountReceived ?? batch.totalPayable ?? batch.grossFreight ?? 0;
    const target = batch.totalPayable ?? batch.grossFreight ?? 0;
    const finalStatus: BillingBatchStatus = amount >= target ? 'PAID' : 'SHORT_PAID';

    // Record Payment
    await this.recordPayment({
      billingBatchId: batchId,
      amountReceived: amount,
      paymentDate: date,
      paymentMethod: paymentData?.paymentMethod || 'CHECK',
      referenceCode: paymentData?.referenceCode || '',
      status: 'CONFIRMED'
    });

    this.batches.update(list => 
      list.map(b => b.id === batchId ? { ...b, status: finalStatus, paidDate: date } : b)
    );
    await this.firestore.updateDocument('billingBatches', batchId, { status: finalStatus, paidDate: date });

    if (Array.isArray(batch.tripIds)) {
      const tripStatus = finalStatus === 'PAID' ? 'PAID' : 'SHORT_PAID';
      for (const tripId of batch.tripIds) {
        await this.dispatchStore.updateTrip(tripId, { billingStatus: tripStatus });
      }
    }
  }

  async saveBatch(batch: BillingBatch): Promise<void> {
    this.batches.update(list => [batch, ...list.filter(b => b.id !== batch.id)]);
    await this.firestore.saveDocument('billingBatches', batch.id, batch);
  }

  async submitDraftBatch(batchId: string): Promise<void> {
    await this.markAsBilled(batchId);
  }

  async deleteDraftBatch(batchId: string): Promise<void> {
    const batch = this.getBatchById(batchId);
    this.batches.update(list => list.filter(b => b.id !== batchId));
    await this.firestore.deleteDocument('billingBatches', batchId);

    // Release trips back to READY_TO_BILL
    if (batch && Array.isArray(batch.tripIds)) {
      for (const tripId of batch.tripIds) {
        await this.dispatchStore.updateTrip(tripId, { billingStatus: 'READY_TO_BILL', billingBatchId: undefined });
      }
    }
  }

  async recordPayment(payment: Omit<PaymentRecord, 'id'>): Promise<PaymentRecord> {
    const newPayment: PaymentRecord = {
      ...payment,
      id: 'pay-' + Date.now() + '-' + Math.random().toString(36).substring(2, 5)
    };

    this.payments.update(list => [newPayment, ...list]);
    await this.firestore.saveDocument('payments', newPayment.id, newPayment);
    return newPayment;
  }
}

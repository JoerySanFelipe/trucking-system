import { Injectable, signal, computed, inject } from '@angular/core';
import { 
  Trip, 
  TripStatus, 
  BillingStatus, 
  COHEntry, 
  PendingDriverSubmission,
  TripCostItem,
  TripReviewLog,
  Client,
  DEFAULT_CLIENTS
} from '../../models/tms.models';
import { FirestoreAdapterService } from '../../infrastructure/firebase/firestore-adapter.service';
import { FinanceCalculator } from '../../domain/rules/finance-calculator';
import { FleetStore } from './fleet.store';

@Injectable({
  providedIn: 'root'
})
export class DispatchStore {
  private firestore = inject(FirestoreAdapterService);
  private fleetStore = inject(FleetStore);

  // Core State Signals (Initialized empty, populated directly from Cloud Firestore)
  readonly trips = signal<Trip[]>([]);
  readonly dispatches = this.trips; // Alias for backward-compatibility
  readonly pendingSubmissions = signal<PendingDriverSubmission[]>([]);
  readonly clients = signal<Client[]>(DEFAULT_CLIENTS);

  // Loading State Signal
  readonly isLoading = signal<boolean>(true);

  // Computed Queries
  readonly activeTrips = computed(() => 
    this.trips().filter(t => t.status === 'DISPATCHED' || t.status === 'IN_TRANSIT')
  );

  readonly podReviewTrips = computed(() => 
    this.trips().filter(t => t.status === 'PENDING_LIQUIDATION' || t.status === 'ARRIVED' || (t.status as any) === 'POD_SUBMITTED' || t.status === 'FOR_REVIEW')
  );

  readonly readyToBillTrips = computed(() => 
    this.trips().filter(t => t.billingStatus === 'READY_TO_BILL')
  );

  // O(1) Trip Lookup Map
  readonly tripMap = computed(() => {
    const map = new Map<string, Trip>();
    for (const trip of this.trips()) {
      map.set(trip.id, trip);
      if (trip.tloNumber) {
        map.set('TLO_' + trip.tloNumber, trip);
      }
    }
    return map;
  });

  constructor() {
    this.initLiveSync();
  }

  private initLiveSync() {
    this.firestore.observeCollection<any>('dispatches', items => {
      const normalized: Trip[] = (items || []).map(t => {
        const cleanTripNumber = t.tripNumber !== undefined && t.tripNumber !== null
          ? (typeof t.tripNumber === 'number' ? t.tripNumber : (Number(String(t.tripNumber).replace(/\D/g, '')) || undefined))
          : undefined;

        const cleanTloNumber = (t.tloNumber !== undefined && t.tloNumber !== null && t.tloNumber !== '' && t.tloNumber !== 0)
          ? (typeof t.tloNumber === 'number' ? t.tloNumber : (Number(String(t.tloNumber).replace(/\D/g, '')) || t.tloNumber))
          : '';

        const plate = t.truck?.plateNumber || t.plateNumber || '';
        const drv = t.truck?.driver || (t.driverName ? { id: 'crew-d-1', name: t.driverName } : { id: '', name: '' });
        const hlp = (t.truck?.helper && t.truck.helper.name && t.truck.helper.name !== 'Unassigned' && t.truck.helper.name !== 'None')
          ? t.truck.helper
          : (t.helperName && t.helperName !== 'Unassigned' && t.helperName !== 'None' ? { id: 'crew-h-1', name: t.helperName } : null);

        const orig = t.route?.origin || t.origin || t.originFrom || '';
        const dest = t.route?.destination || t.destination || t.destinationTo || '';
        const rTag = t.route?.routeTag || t.routeTag || 'FRONTLOAD';

        const commodity = t.cargo?.commodity || t.commodity || '';
        const bagCount = Number(t.cargo?.bagCount ?? t.bagCount ?? 0);
        const tons = (t.cargo?.tonnage !== undefined && t.cargo?.tonnage !== null)
          ? Number(t.cargo.tonnage)
          : (t.weightTons !== undefined && t.weightTons !== null ? Number(t.weightTons) : (t.tonnage !== undefined && t.tonnage !== null ? Number(t.tonnage) : undefined));

        const rType = t.pricing?.rateType || t.rateType || 'PER_TON';
        const rate = (t.pricing?.truckRate !== undefined && t.pricing?.truckRate !== null)
          ? Number(t.pricing.truckRate)
          : (t.truckRate !== undefined && t.truckRate !== null ? Number(t.truckRate) : (t.baseRate !== undefined && t.baseRate !== null ? Number(t.baseRate) : undefined));

        const rerouteAmount = t.pricing?.rerouteFee !== undefined 
          ? Number(t.pricing.rerouteFee) 
          : (t.rerouteFee !== undefined ? Number(t.rerouteFee) : (t.rerouteFeeApplied ? 3600 : 0));
        const extra = Number(t.pricing?.extraFees ?? t.extraFees ?? 0);
        const freight = (t.pricing?.grossFreight !== undefined && t.pricing?.grossFreight !== null)
          ? Number(t.pricing.grossFreight)
          : (t.totalFreightCharge !== undefined && t.totalFreightCharge !== null ? Number(t.totalFreightCharge) : (t.freightRevenue !== undefined && t.freightRevenue !== null ? Number(t.freightRevenue) : undefined));

        const dSal = Number(t.payroll?.driverSalary ?? t.driverSalary ?? 0);
        const hSal = Number(t.payroll?.helperSalary ?? t.helperSalary ?? 0);
        const totalPayroll = Number(t.payroll?.totalCrewPayroll ?? (dSal + hSal));
        const dPayStatus: 'UNPAID' | 'PAID' = (t.payroll?.driverPayrollStatus === 'PAID' || t.driverPayrollStatus === 'PAID') ? 'PAID' : 'UNPAID';
        const dPaidAt: string | null = t.payroll?.driverPaidAt || t.driverPaidAt || null;
        const dPayoutId: string | null = t.payroll?.driverPayoutId || t.driverPayoutId || null;

        const cohList = t.cashLedger?.entries || t.cohEntries || [];
        const carryover = t.cashLedger?.previousCarryover || t.previousCarryover || {
          amount: 0,
          type: 'BALANCED',
          fromTloNumber: ''
        };

        const cohDebits = cohList
          .filter((e: any) => e.type === 'DEBIT')
          .reduce((sum: number, e: any) => sum + (Number(e.amount) || 0), 0);
        const flatExpenses = (Number(t.travelExpenses) || 0) + (Number(t.dieselExpenses) || 0) + (Number(t.foodExpenses) || 0);
        const opExpenses = t.operatingExpenses !== undefined
          ? Number(t.operatingExpenses)
          : (cohDebits > 0 ? cohDebits : (flatExpenses > 0 ? flatExpenses : (t.cost !== undefined ? Number(t.cost) : FinanceCalculator.calculateTotalCost(t.costItems))));
        const totalTripCost = t.totalTripCost !== undefined
          ? Number(t.totalTripCost)
          : Math.round((opExpenses + totalPayroll) * 100) / 100;
        const netIncome = t.netIncome !== undefined
          ? Number(t.netIncome)
          : (freight !== undefined ? Math.round((freight - totalTripCost) * 100) / 100 : undefined);

        return {
          ...t,
          id: t.id,
          bookingNumber: t.bookingNumber || '',
          tripNumber: cleanTripNumber,
          tloNumber: cleanTloNumber,
          client: t.client || '',
          dispatchedDate: t.dispatchedDate || t.dispatchedAt?.split('T')[0] || '',
          deliveredDate: t.deliveredDate || t.deliveredAt?.split('T')[0] || '',
          status: t.status || 'DISPATCHED',
          billingStatus: t.billingStatus || 'READY_TO_BILL',
          podStatus: t.podStatus || 'PENDING',
          podImageUrl: t.podImageUrl || null,

          // ── Organised Clean Grouped Structure
          route: {
            origin: orig,
            destination: dest,
            routeTag: rTag
          },
          cargo: {
            commodity,
            bagCount,
            ...(tons !== undefined ? { tonnage: tons } : {})
          },
          truck: {
            plateNumber: plate,
            driver: drv,
            helper: hlp
          },
          pricing: {
            rateType: rType,
            ...(rate !== undefined ? { truckRate: rate } : {}),
            rerouteFee: rerouteAmount,
            extraFees: extra,
            ...(freight !== undefined ? { grossFreight: freight } : {})
          },
          payroll: {
            driverSalary: dSal,
            helperSalary: hSal,
            totalCrewPayroll: totalPayroll,
            driverPayrollStatus: dPayStatus,
            driverPaidAt: dPaidAt,
            driverPayoutId: dPayoutId
          },
          cashLedger: {
            previousCarryover: carryover,
            entries: cohList
          },

          // ── Root accessors for zero-regression component compatibility
          origin: orig,
          originFrom: orig,
          destination: dest,
          destinationTo: dest,
          routeTag: rTag,
          commodity,
          bagCount,
          plateNumber: plate,
          driverName: drv.name,
          helperName: hlp?.name || '',
          truckRate: rate,
          baseRate: rate,
          rateType: rType,
          weightTons: tons,
          tonnage: tons,
          totalFreightCharge: freight,
          freightRevenue: freight,
          rerouteFee: rerouteAmount,
          rerouteFeeApplied: rerouteAmount > 0,
          extraFees: extra,
          driverSalary: dSal,
          helperSalary: hSal,
          driverPayrollStatus: dPayStatus,
          driverPaidAt: dPaidAt,
          driverPayoutId: dPayoutId,
          cohEntries: cohList,
          previousCarryover: carryover,
          cost: opExpenses,
          operatingExpenses: opExpenses,
          totalTripCost: totalTripCost,
          netIncome: netIncome,
          createdAt: t.createdAt || t.dispatchedAt || new Date().toISOString(),
          updatedAt: t.updatedAt || new Date().toISOString()
        };
      });
      this.trips.set(normalized);
      this.isLoading.set(false);
      this.reconcileActiveTripCrewStatuses();
    }, () => {
      this.isLoading.set(false);
    });

    // Observe Clients from Firestore
    this.firestore.observeCollection<Client>('clients', remoteClients => {
      if (remoteClients && remoteClients.length > 0) {
        // Merge with DEFAULT_CLIENTS preserving uniques by ID
        const map = new Map<string, Client>();
        for (const def of DEFAULT_CLIENTS) map.set(def.id, def);
        for (const rem of remoteClients) map.set(rem.id, rem);
        this.clients.set(Array.from(map.values()));
      } else {
        this.clients.set(DEFAULT_CLIENTS);
      }
    });
  }

  async addClient(clientData: Partial<Client>): Promise<Client> {
    const id = clientData.id || `cli-${Date.now()}`;
    const newClient: Client = {
      id,
      name: clientData.name || 'New Client',
      code: clientData.code || clientData.name?.substring(0, 4).toUpperCase() || 'CLI',
      status: clientData.status || 'Active',
      billingTermsDays: clientData.billingTermsDays || 30,
      defaultCommodity: clientData.defaultCommodity || 'General Cargo',
      contactPerson: clientData.contactPerson,
      contactNumber: clientData.contactNumber,
      email: clientData.email,
      address: clientData.address,
      presetRoutes: clientData.presetRoutes || [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    this.clients.update(list => [newClient, ...list]);
    await this.firestore.saveDocument('clients', id, newClient);
    return newClient;
  }

  getTripById(id: string): Trip | undefined {
    return this.tripMap().get(id);
  }

  getTripByTlo(tloNumber: string): Trip | undefined {
    return this.tripMap().get('TLO_' + tloNumber);
  }

  async addTrip(tripData: Partial<Trip>): Promise<Trip> {
    const newId = tripData.id || 'trp-' + Date.now();
    const rateType = tripData.pricing?.rateType || tripData.rateType || 'PER_TON';
    
    // Read raw rate & tons strictly without phantom defaults
    const rawRate = tripData.pricing?.truckRate ?? tripData.truckRate ?? tripData.baseRate;
    const rate = (rawRate !== undefined && rawRate !== null && !isNaN(Number(rawRate))) 
      ? Number(rawRate) 
      : undefined;

    const rawTons = tripData.cargo?.tonnage ?? tripData.weightTons ?? tripData.tonnage;
    const tons = (rawTons !== undefined && rawTons !== null && !isNaN(Number(rawTons))) 
      ? Number(rawTons) 
      : undefined;

    // 1. Calculate Freight Revenue only if rate or tons are provided
    const rerouteAmount = tripData.pricing?.rerouteFee !== undefined 
      ? Number(tripData.pricing.rerouteFee) 
      : (tripData.rerouteFee !== undefined ? Number(tripData.rerouteFee) : (tripData.rerouteFeeApplied ? 3600 : 0));
    const extra = Number(tripData.pricing?.extraFees ?? tripData.extraFees ?? 0);
    const freight = (rate !== undefined && (rate > 0 || (tons !== undefined && tons > 0)))
      ? FinanceCalculator.calculateFreight(
          rateType,
          rate || 0,
          tons || 0,
          false,
          rerouteAmount + extra
        )
      : undefined;

    const cohList = tripData.cashLedger?.entries || tripData.cohEntries || [];
    const carryover = tripData.cashLedger?.previousCarryover || tripData.previousCarryover || {
      amount: 0,
      type: 'BALANCED',
      fromTloNumber: ''
    };

    // 2. Calculate Total Cost & Operating Expenses
    const cohDebits = cohList
      .filter((e: any) => e.type === 'DEBIT')
      .reduce((sum: number, e: any) => sum + (Number(e.amount) || 0), 0);
    const flatExpenses = (Number(tripData.travelExpenses) || 0) + (Number(tripData.dieselExpenses) || 0) + (Number(tripData.foodExpenses) || 0);
    const opExpenses = cohDebits > 0 ? cohDebits : (flatExpenses > 0 ? flatExpenses : (tripData.cost !== undefined ? Number(tripData.cost) : FinanceCalculator.calculateTotalCost(tripData.costItems)));

    // 3. Calculate Net Company Income & Total Trip Cost
    const driverSal = Number(tripData.payroll?.driverSalary ?? tripData.driverSalary) || 0;
    const helperSal = Number(tripData.payroll?.helperSalary ?? tripData.helperSalary) || 0;
    const totalPayroll = driverSal + helperSal;
    const totalTripCost = Math.round((opExpenses + totalPayroll) * 100) / 100;
    const net = freight !== undefined ? Math.round((freight - totalTripCost) * 100) / 100 : undefined;

    const plate = tripData.truck?.plateNumber || tripData.plateNumber || '';
    const driver = tripData.truck?.driver || (tripData.driverName ? { id: 'crew-001', name: tripData.driverName } : { id: '', name: '' });
    const helper = tripData.truck?.helper ?? (tripData.helperName ? { id: 'crew-002', name: tripData.helperName } : null);

    // Ensure tripNumber and tloNumber are strictly numeric or clean string if provided
    const cleanTlo = typeof tripData.tloNumber === 'number'
      ? (tripData.tloNumber === 0 ? '' : tripData.tloNumber)
      : (tripData.tloNumber ? (Number(String(tripData.tloNumber).replace(/\D/g, '')) || tripData.tloNumber) : '');

    const cleanTripNum = typeof tripData.tripNumber === 'number'
      ? tripData.tripNumber
      : (Number(String(tripData.tripNumber || '').replace(/\D/g, '')) || (this.trips().length + 1));

    const orig = tripData.route?.origin || tripData.originFrom || tripData.origin || '';
    const dest = tripData.route?.destination || tripData.destinationTo || tripData.destination || '';
    const rTag = tripData.route?.routeTag || tripData.routeTag || 'FRONTLOAD';
    const commodity = tripData.cargo?.commodity || tripData.commodity || '';
    const bagCount = Number(tripData.cargo?.bagCount ?? tripData.bagCount ?? 0);

    const fullTrip: Trip = {
      id: newId,
      bookingNumber: tripData.bookingNumber?.trim() || '',
      tripNumber: cleanTripNum,
      tloNumber: cleanTlo,
      client: tripData.client || '',
      dispatchedDate: tripData.dispatchedDate || tripData.dispatchedAt?.split('T')[0] || new Date().toISOString().split('T')[0],
      deliveredDate: tripData.deliveredDate || tripData.deliveredAt?.split('T')[0] || '',
      status: tripData.status || 'DISPATCHED',
      billingStatus: tripData.billingStatus || 'READY_TO_BILL',
      podStatus: tripData.podStatus || 'PENDING',
      podImageUrl: tripData.podImageUrl || null,

      // ── Organised Clean Grouped Structure
      route: {
        origin: orig,
        destination: dest,
        routeTag: rTag
      },
      cargo: {
        commodity,
        bagCount,
        ...(tons !== undefined ? { tonnage: tons } : {})
      },
      truck: {
        plateNumber: plate,
        driver,
        helper
      },
      pricing: {
        rateType,
        ...(rate !== undefined ? { truckRate: rate } : {}),
        rerouteFee: rerouteAmount,
        extraFees: extra,
        ...(freight !== undefined ? { grossFreight: freight } : {})
      },
      payroll: {
        driverSalary: driverSal,
        helperSalary: helperSal,
        totalCrewPayroll: driverSal + helperSal,
        driverPayrollStatus: tripData.payroll?.driverPayrollStatus || tripData.driverPayrollStatus || 'UNPAID',
        driverPaidAt: tripData.payroll?.driverPaidAt || tripData.driverPaidAt || null,
        driverPayoutId: tripData.payroll?.driverPayoutId || tripData.driverPayoutId || null
      },
      cashLedger: {
        previousCarryover: {
          amount: Number(carryover.amount) || 0,
          type: carryover.type || 'BALANCED',
          fromTloNumber: carryover.fromTloNumber ? String(carryover.fromTloNumber) : ''
        },
        entries: cohList
      },

      // ── Compatibility accessors for UI
      origin: orig,
      originFrom: orig,
      destination: dest,
      destinationTo: dest,
      routeTag: rTag,
      commodity,
      bagCount,
      plateNumber: plate,
      driverName: driver.name,
      helperName: helper?.name || '',
      truckRate: rate,
      baseRate: rate,
      rateType,
      weightTons: tons,
      tonnage: tons,
      totalFreightCharge: freight,
      freightRevenue: freight,
      rerouteFee: rerouteAmount,
      rerouteFeeApplied: rerouteAmount > 0,
      extraFees: extra,
      driverSalary: driverSal,
      helperSalary: helperSal,
      driverPayrollStatus: tripData.payroll?.driverPayrollStatus || tripData.driverPayrollStatus || 'UNPAID',
      driverPaidAt: tripData.payroll?.driverPaidAt || tripData.driverPaidAt || null,
      driverPayoutId: tripData.payroll?.driverPayoutId || tripData.driverPayoutId || null,
      cohEntries: cohList,
      previousCarryover: carryover,
      previousTripBalance: tripData.previousTripBalance,
      notes: tripData.notes,
      operatingExpenses: opExpenses,
      totalTripCost: totalTripCost,
      cost: opExpenses,
      netIncome: net,
      dispatchedAt: tripData.dispatchedAt || new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    // Optimistic UI Update
    this.trips.update(list => [fullTrip, ...list]);

    // Firestore Sync (Saves strictly the 100% clean, organized entity schema!)
    const firestoreDocument = this.serializeCleanTripForFirestore(fullTrip);
    await this.firestore.saveDocument('dispatches', newId, firestoreDocument);

    // Auto-sync live fleet availability for newly created trip status
    if (fullTrip.status) {
      await this.syncFleetAvailabilityForTripStatus(newId, fullTrip.status);
    }

    return fullTrip;
  }

  // Alias for backward compatibility
  async addDispatch(trip: Partial<Trip>): Promise<Trip> {
    return this.addTrip(trip);
  }

  async updateTrip(tripId: string, updates: Partial<Trip>): Promise<void> {
    const timestamp = new Date().toISOString();
    let updatedTripResult: Trip | null = null;

    this.trips.update(list => 
      list.map(t => {
        if (t.id === tripId) {
          const merged: Trip = { ...t, ...updates, updatedAt: timestamp };

          // Sync grouped sub-objects if flat updates were passed
          if (updates.origin !== undefined || updates.destination !== undefined || updates.routeTag !== undefined || updates.route !== undefined) {
            merged.route = {
              origin: updates.route?.origin ?? updates.origin ?? merged.route?.origin ?? merged.origin ?? '',
              destination: updates.route?.destination ?? updates.destination ?? merged.route?.destination ?? merged.destination ?? '',
              routeTag: updates.route?.routeTag ?? updates.routeTag ?? merged.route?.routeTag ?? merged.routeTag ?? 'FRONTLOAD'
            };
            merged.origin = merged.route.origin;
            merged.destination = merged.route.destination;
            merged.routeTag = merged.route.routeTag;
          }

          if (updates.commodity !== undefined || updates.bagCount !== undefined || updates.weightTons !== undefined || updates.tonnage !== undefined || updates.cargo !== undefined) {
            merged.cargo = {
              commodity: updates.cargo?.commodity ?? updates.commodity ?? merged.cargo?.commodity ?? merged.commodity ?? '',
              bagCount: Number(updates.cargo?.bagCount ?? updates.bagCount ?? merged.cargo?.bagCount ?? merged.bagCount ?? 0),
              tonnage: Number(updates.cargo?.tonnage ?? updates.weightTons ?? updates.tonnage ?? merged.cargo?.tonnage ?? merged.tonnage ?? 0)
            };
            merged.commodity = merged.cargo.commodity;
            merged.bagCount = merged.cargo.bagCount;
            merged.weightTons = merged.cargo.tonnage;
            merged.tonnage = merged.cargo.tonnage;
          }

          if (
            updates.driverSalary !== undefined ||
            updates.helperSalary !== undefined ||
            updates.driverPayrollStatus !== undefined ||
            updates.driverPaidAt !== undefined ||
            updates.driverPayoutId !== undefined ||
            updates.payroll !== undefined
          ) {
            const dSal = Number(updates.payroll?.driverSalary ?? updates.driverSalary ?? merged.payroll?.driverSalary ?? merged.driverSalary ?? 0);
            const hSal = Number(updates.payroll?.helperSalary ?? updates.helperSalary ?? merged.payroll?.helperSalary ?? merged.helperSalary ?? 0);
            const dPayStatus: 'UNPAID' | 'PAID' =
              (updates.payroll?.driverPayrollStatus ?? updates.driverPayrollStatus ?? merged.payroll?.driverPayrollStatus ?? merged.driverPayrollStatus) === 'PAID'
                ? 'PAID'
                : 'UNPAID';
            const dPaidAt: string | null =
              updates.payroll?.driverPaidAt !== undefined
                ? updates.payroll.driverPaidAt
                : (updates.driverPaidAt !== undefined ? updates.driverPaidAt : (merged.payroll?.driverPaidAt ?? merged.driverPaidAt ?? null));
            const dPayoutId: string | null =
              updates.payroll?.driverPayoutId !== undefined
                ? updates.payroll.driverPayoutId
                : (updates.driverPayoutId !== undefined ? updates.driverPayoutId : (merged.payroll?.driverPayoutId ?? merged.driverPayoutId ?? null));
            merged.payroll = {
              driverSalary: dSal,
              helperSalary: hSal,
              totalCrewPayroll: dSal + hSal,
              driverPayrollStatus: dPayStatus,
              driverPaidAt: dPaidAt,
              driverPayoutId: dPayoutId
            };
            merged.driverSalary = dSal;
            merged.helperSalary = hSal;
            merged.driverPayrollStatus = dPayStatus;
            merged.driverPaidAt = dPaidAt;
            merged.driverPayoutId = dPayoutId;
          }

          if (updates.cohEntries !== undefined || updates.cashLedger !== undefined) {
            merged.cashLedger = {
              previousCarryover: updates.cashLedger?.previousCarryover || merged.cashLedger?.previousCarryover || merged.previousCarryover || { amount: 0, type: 'BALANCED', fromTloNumber: '' },
              entries: updates.cashLedger?.entries || updates.cohEntries || merged.cashLedger?.entries || merged.cohEntries || []
            };
            merged.cohEntries = merged.cashLedger.entries;
          }

          // Recalculate freight if pricing fields changed
          if (updates.truckRate !== undefined || updates.weightTons !== undefined || updates.rateType !== undefined || updates.baseRate !== undefined || updates.tonnage !== undefined || updates.rerouteFee !== undefined || updates.rerouteFeeApplied !== undefined || updates.pricing !== undefined) {
            const rawRate = updates.pricing?.truckRate ?? updates.truckRate ?? updates.baseRate ?? merged.pricing?.truckRate ?? merged.truckRate;
            const rate = (rawRate !== undefined && rawRate !== null && !isNaN(Number(rawRate))) ? Number(rawRate) : undefined;

            const rawTons = updates.cargo?.tonnage ?? updates.weightTons ?? updates.tonnage ?? merged.cargo?.tonnage ?? merged.tonnage;
            const tons = (rawTons !== undefined && rawTons !== null && !isNaN(Number(rawTons))) ? Number(rawTons) : undefined;

            const rType = updates.pricing?.rateType ?? updates.rateType ?? merged.pricing?.rateType ?? merged.rateType ?? 'PER_TON';
            const rerouteAmount = updates.pricing?.rerouteFee !== undefined 
              ? Number(updates.pricing.rerouteFee) 
              : (updates.rerouteFee !== undefined ? Number(updates.rerouteFee) : (updates.rerouteFeeApplied ? 3600 : (merged.pricing?.rerouteFee ?? (merged.rerouteFeeApplied ? 3600 : 0))));
            const extra = Number(updates.pricing?.extraFees ?? updates.extraFees ?? merged.pricing?.extraFees ?? merged.extraFees ?? 0);

            const hasAnyPricing = rate !== undefined || tons !== undefined || rerouteAmount > 0 || extra > 0;
            const freight = hasAnyPricing ? FinanceCalculator.calculateFreight(
              rType,
              rate || 0,
              tons || 0,
              false,
              rerouteAmount + extra
            ) : undefined;

            merged.pricing = {
              rateType: rType,
              ...(rate !== undefined ? { truckRate: rate } : {}),
              rerouteFee: rerouteAmount,
              extraFees: extra,
              ...(freight !== undefined ? { grossFreight: freight } : {})
            };
            merged.truckRate = rate;
            merged.baseRate = rate;
            merged.weightTons = tons;
            merged.tonnage = tons;
            merged.rerouteFee = rerouteAmount;
            merged.rerouteFeeApplied = rerouteAmount > 0;
            merged.extraFees = extra;
            merged.freightRevenue = freight;
            merged.totalFreightCharge = freight;
          }

          // Recalculate net income & total trip cost
          const cohDebits = (merged.cashLedger?.entries || merged.cohEntries || [])
            .filter((e: any) => e.type === 'DEBIT')
            .reduce((sum: number, e: any) => sum + (Number(e.amount) || 0), 0);
          const flatExpenses = (Number(merged.travelExpenses) || 0) + (Number(merged.dieselExpenses) || 0) + (Number(merged.foodExpenses) || 0);
          const opExpenses = cohDebits > 0 ? cohDebits : (flatExpenses > 0 ? flatExpenses : (merged.cost !== undefined ? Number(merged.cost) : FinanceCalculator.calculateTotalCost(merged.costItems)));
          const totalPayroll = (merged.payroll?.totalCrewPayroll) || ((merged.driverSalary || 0) + (merged.helperSalary || 0));
          const totalTripCost = Math.round((opExpenses + totalPayroll) * 100) / 100;
          const gross = merged.pricing?.grossFreight ?? merged.totalFreightCharge ?? merged.freightRevenue ?? 0;
          const net = Math.round((gross - totalTripCost) * 100) / 100;

          merged.cost = opExpenses;
          merged.operatingExpenses = opExpenses;
          merged.totalTripCost = totalTripCost;
          merged.netIncome = net;

          updatedTripResult = merged;
          return merged;
        }
        return t;
      })
    );

    if (updatedTripResult) {
      const finalTrip: Trip = updatedTripResult;
      const firestoreDocument = this.serializeCleanTripForFirestore(finalTrip);
      await this.firestore.updateDocument('dispatches', tripId, firestoreDocument);
      if (updates.status !== undefined) {
        await this.syncFleetAvailabilityForTripStatus(tripId, updates.status);
      } else if (updates.driverName !== undefined || updates.helperName !== undefined || updates.plateNumber !== undefined || updates.truck !== undefined) {
        if (finalTrip.status) {
          await this.syncFleetAvailabilityForTripStatus(tripId, finalTrip.status);
        }
      }
    }
  }

  /**
   * Atomically marks specific completed trips as PAID for Driver Payroll
   */
  async markTripsDriverPayrollPaid(tripIds: string[], payoutId: string, paidDate: string): Promise<void> {
    if (!tripIds || tripIds.length === 0) return;
    const idSet = new Set(tripIds);
    const now = new Date().toISOString();
    const batchUpdates: { id: string; data: Record<string, any> }[] = [];

    this.trips.update(list =>
      list.map(t => {
        if (!idSet.has(t.id)) return t;
        const dSal = Number(t.payroll?.driverSalary ?? t.driverSalary ?? 0);
        const hSal = Number(t.payroll?.helperSalary ?? t.helperSalary ?? 0);
        const updatedPayroll = {
          driverSalary: dSal,
          helperSalary: hSal,
          totalCrewPayroll: dSal + hSal,
          driverPayrollStatus: 'PAID' as const,
          driverPaidAt: paidDate,
          driverPayoutId: payoutId
        };

        batchUpdates.push({
          id: t.id,
          data: {
            payroll: updatedPayroll,
            updatedAt: now
          }
        });

        return {
          ...t,
          payroll: updatedPayroll,
          driverPayrollStatus: 'PAID',
          driverPaidAt: paidDate,
          driverPayoutId: payoutId,
          updatedAt: now
        };
      })
    );

    if (batchUpdates.length > 0) {
      await this.firestore.batchUpdateDocuments('dispatches', batchUpdates);
    }
  }

  private serializeCleanTripForFirestore(t: Trip): any {
    const plate = t.truck?.plateNumber || t.plateNumber || '';
    const drv = t.truck?.driver || (t.driverName ? { id: 'crew-d-1', name: t.driverName } : { id: '', name: '' });
    const hlp = (t.truck?.helper && t.truck.helper.name && t.truck.helper.name !== 'Unassigned' && t.truck.helper.name !== 'None') 
      ? { id: t.truck.helper.id || 'crew-h-1', name: t.truck.helper.name }
      : (t.helperName && t.helperName !== 'Unassigned' && t.helperName !== 'None' ? { id: 'crew-h-1', name: t.helperName } : null);

    const orig = t.route?.origin || t.origin || t.originFrom || '';
    const dest = t.route?.destination || t.destination || t.destinationTo || '';
    const rTag = t.route?.routeTag || t.routeTag || 'FRONTLOAD';

    const commodity = t.cargo?.commodity || t.commodity || '';
    const bagCount = Number(t.cargo?.bagCount ?? t.bagCount ?? 0);
    const tons = (t.cargo?.tonnage !== undefined && t.cargo?.tonnage !== null)
      ? Number(t.cargo.tonnage)
      : (t.weightTons !== undefined && t.weightTons !== null ? Number(t.weightTons) : (t.tonnage !== undefined && t.tonnage !== null ? Number(t.tonnage) : undefined));

    const rType = t.pricing?.rateType || t.rateType || 'PER_TON';
    const rate = (t.pricing?.truckRate !== undefined && t.pricing?.truckRate !== null)
      ? Number(t.pricing.truckRate)
      : (t.truckRate !== undefined && t.truckRate !== null ? Number(t.truckRate) : (t.baseRate !== undefined && t.baseRate !== null ? Number(t.baseRate) : undefined));

    const reroute = Number(t.pricing?.rerouteFee ?? t.rerouteFee ?? (t.rerouteFeeApplied ? 3600 : 0));
    const extra = Number(t.pricing?.extraFees ?? t.extraFees ?? 0);
    const gross = (t.pricing?.grossFreight !== undefined && t.pricing?.grossFreight !== null)
      ? Number(t.pricing.grossFreight)
      : (t.totalFreightCharge !== undefined && t.totalFreightCharge !== null ? Number(t.totalFreightCharge) : (t.freightRevenue !== undefined && t.freightRevenue !== null ? Number(t.freightRevenue) : undefined));

    const dSal = Number(t.payroll?.driverSalary ?? t.driverSalary ?? 0);
    const hSal = Number(t.payroll?.helperSalary ?? t.helperSalary ?? 0);
    const totalPayroll = dSal + hSal;

    const cohEntries = t.cashLedger?.entries || t.cohEntries || [];
    const carryover = t.cashLedger?.previousCarryover || t.previousCarryover || {
      amount: 0,
      type: 'BALANCED',
      fromTloNumber: ''
    };

    const cohDebits = cohEntries
      .filter((e: any) => e.type === 'DEBIT')
      .reduce((sum: number, e: any) => sum + (Number(e.amount) || 0), 0);
    const flatExpenses = (Number(t.travelExpenses) || 0) + (Number(t.dieselExpenses) || 0) + (Number(t.foodExpenses) || 0);
    const opExpenses = t.operatingExpenses !== undefined
      ? Number(t.operatingExpenses)
      : (cohDebits > 0 ? cohDebits : (flatExpenses > 0 ? flatExpenses : (Number(t.cost) || 0)));
    const totalTripCost = t.totalTripCost !== undefined
      ? Number(t.totalTripCost)
      : Math.round((opExpenses + totalPayroll) * 100) / 100;
    const netIncome = t.netIncome !== undefined
      ? Number(t.netIncome)
      : (gross !== undefined ? Math.round((gross - totalTripCost) * 100) / 100 : undefined);

    return {
      id: t.id,
      bookingNumber: t.bookingNumber ? String(t.bookingNumber).trim() : null,
      tloNumber: t.tloNumber ? (Number(t.tloNumber) || t.tloNumber) : '',
      tripNumber: Number(t.tripNumber) || 1,
      client: t.client || '',
      dispatchedDate: t.dispatchedDate || '',
      deliveredDate: t.deliveredDate || '',
      status: t.status || 'DISPATCHED',
      billingStatus: t.billingStatus || 'READY_TO_BILL',
      billingBatchId: t.billingBatchId || null,
      billingSaNumber: t.billingSaNumber || null,
      podStatus: t.podStatus || 'PENDING',
      podImageUrl: t.podImageUrl || null,

      route: {
        origin: orig,
        destination: dest,
        routeTag: rTag
      },

      cargo: {
        commodity,
        bagCount,
        ...(tons !== undefined ? { tonnage: tons } : {})
      },

      truck: {
        plateNumber: plate,
        driver: drv,
        helper: hlp
      },

      pricing: {
        rateType: rType,
        ...(rate !== undefined ? { truckRate: rate } : {}),
        rerouteFee: reroute,
        extraFees: extra,
        ...(gross !== undefined ? { grossFreight: gross } : {})
      },

      payroll: {
        driverSalary: dSal,
        helperSalary: hSal,
        totalCrewPayroll: totalPayroll,
        driverPayrollStatus: (t.payroll?.driverPayrollStatus === 'PAID' || t.driverPayrollStatus === 'PAID') ? 'PAID' : 'UNPAID',
        driverPaidAt: t.payroll?.driverPaidAt || t.driverPaidAt || null,
        driverPayoutId: t.payroll?.driverPayoutId || t.driverPayoutId || null
      },

      operatingExpenses: opExpenses,
      totalTripCost: totalTripCost,
      ...(netIncome !== undefined ? { netIncome: netIncome } : {}),

      cashLedger: {
        previousCarryover: {
          amount: Number(carryover.amount) || 0,
          type: carryover.type || 'BALANCED',
          fromTloNumber: carryover.fromTloNumber ? String(carryover.fromTloNumber) : ''
        },
        entries: cohEntries
      },

      createdAt: t.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),

      ...(t.reviewReason !== undefined ? { reviewReason: t.reviewReason } : {}),
      ...(t.reviewedBy !== undefined ? { reviewedBy: t.reviewedBy } : {}),
      ...(t.reviewedAt !== undefined ? { reviewedAt: t.reviewedAt } : {}),
      ...(t.reviewCategories !== undefined ? { reviewCategories: t.reviewCategories } : {}),
      ...(t.resolutionNotes !== undefined ? { resolutionNotes: t.resolutionNotes } : {}),
      ...(t.resolvedBy !== undefined ? { resolvedBy: t.resolvedBy } : {}),
      ...(t.resolvedAt !== undefined ? { resolvedAt: t.resolvedAt } : {}),
      ...(t.reviewHistory !== undefined ? { reviewHistory: t.reviewHistory } : {}),
      ...(t.isResolved !== undefined ? { isResolved: t.isResolved } : {})
    };
  }

  async addTripCost(tripId: string, costItem: Omit<TripCostItem, 'id'>): Promise<TripCostItem> {
    const newCost: TripCostItem = {
      ...costItem,
      id: `cst_${Date.now()}_${costItem.date || new Date().toISOString().split('T')[0]}`
    };

    let updatedCosts: TripCostItem[] = [];
    this.trips.update(list =>
      list.map(t => {
        if (t.id === tripId) {
          updatedCosts = [newCost, ...(t.costItems || [])];
          const totalCost = FinanceCalculator.calculateTotalCost(updatedCosts);
          const net = FinanceCalculator.calculateCompanyNetIncome(
            t.freightRevenue ?? t.totalFreightCharge ?? 0,
            totalCost,
            (t.driverSalary || 0) + (t.helperSalary || 0)
          );
          return { ...t, costItems: updatedCosts, cost: totalCost, netIncome: net, updatedAt: new Date().toISOString() };
        }
        return t;
      })
    );

    await this.firestore.updateDocument('dispatches', tripId, { costItems: updatedCosts });
    return newCost;
  }

  async updateTripStatus(
    tripId: string, 
    status: TripStatus, 
    metadata?: Partial<Trip>
  ): Promise<void> {
    await this.updateTrip(tripId, { status, ...(metadata || {}) });
    await this.syncFleetAvailabilityForTripStatus(tripId, status);
  }

  async flagTripForReview(
    tripId: string, 
    payload: { reason: string; categories: string[]; flaggedBy: string }
  ): Promise<void> {
    const timestamp = new Date().toISOString();
    const updates: Partial<Trip> = {
      status: 'FOR_REVIEW',
      reviewReason: payload.reason.trim(),
      reviewCategories: payload.categories || [],
      reviewedBy: payload.flaggedBy || 'Staff User',
      reviewedAt: timestamp,
      isResolved: false
    };
    await this.updateTrip(tripId, updates);
  }

  async resolveTripReview(
    tripId: string, 
    payload: { resolutionNotes: string; resolvedBy: string; targetStatus: TripStatus }
  ): Promise<void> {
    const trip = this.trips().find(t => t.id === tripId);
    if (!trip) return;

    const timestamp = new Date().toISOString();
    const currentReviewLog: TripReviewLog = {
      id: `rev-${Date.now()}`,
      flaggedBy: trip.reviewedBy || 'Staff User',
      flaggedAt: trip.reviewedAt || timestamp,
      reason: trip.reviewReason || '',
      categories: trip.reviewCategories || [],
      resolvedBy: payload.resolvedBy || 'Authorized Staff',
      resolvedAt: timestamp,
      resolutionNotes: payload.resolutionNotes.trim(),
      resolvedStatus: payload.targetStatus
    };

    const updatedHistory = [...(trip.reviewHistory || []), currentReviewLog];

    const updates: Partial<Trip> = {
      status: payload.targetStatus,
      isResolved: true,
      resolvedBy: payload.resolvedBy || 'Authorized Staff',
      resolvedAt: timestamp,
      resolutionNotes: payload.resolutionNotes.trim(),
      reviewHistory: updatedHistory
    };

    await this.updateTrip(tripId, updates);
    await this.syncFleetAvailabilityForTripStatus(tripId, payload.targetStatus);
  }

  async completeTrip(tripId: string): Promise<void> {
    const timestamp = new Date().toISOString();
    const updates: Partial<Trip> = {
      status: 'COMPLETED',
      billingStatus: 'READY_TO_BILL',
      deliveredDate: timestamp.split('T')[0],
      deliveredAt: timestamp
    };
    await this.updateTrip(tripId, updates);
    await this.syncFleetAvailabilityForTripStatus(tripId, 'COMPLETED');
  }

  async updateBillingStatus(tripId: string, billingStatus: BillingStatus): Promise<void> {
    await this.updateTrip(tripId, { billingStatus });
  }

  async approvePOD(tripId: string, podImageUrl?: string | null): Promise<void> {
    const updates: Partial<Trip> = {
      podStatus: 'APPROVED',
      status: 'PENDING_LIQUIDATION',
      billingStatus: 'READY_TO_BILL',
      deliveredDate: new Date().toISOString().split('T')[0],
      deliveredAt: new Date().toISOString(),
      ...(podImageUrl ? { podImageUrl } : {})
    };
    await this.updateTrip(tripId, updates);
    await this.syncFleetAvailabilityForTripStatus(tripId, 'PENDING_LIQUIDATION');
  }

  async flagPOD(tripId: string, podFlagReason: string): Promise<void> {
    await this.updateTrip(tripId, {
      podStatus: 'FLAGGED_BLURRY',
      podFlagReason,
      status: 'FOR_REVIEW'
    });
  }

  private async syncFleetAvailabilityForTripStatus(tripId: string, status: TripStatus): Promise<void> {
    const trip = this.getTripById(tripId);
    if (!trip) return;
    const plate = trip.truck?.plateNumber || trip.plateNumber;
    const driverName = trip.truck?.driver?.name || trip.driverName;
    const helperName = trip.truck?.helper?.name || trip.helperName;

    // Rule 1: Once 'PENDING_LIQUIDATION', 'COMPLETED', or 'ARRIVED', truck becomes 'Available' and crew becomes 'Active'
    if (status === 'PENDING_LIQUIDATION' || status === 'COMPLETED' || status === 'ARRIVED') {
      if (plate) {
        await this.fleetStore.updateTruckStatus(plate, 'Available');
      }
      if (driverName && driverName !== 'Unassigned' && driverName !== 'None') {
        const driverMember = this.fleetStore.getCrewByName(driverName);
        if (driverMember) {
          await this.fleetStore.updateCrewMember(driverMember.id, { status: 'Active' });
        }
      }
      if (helperName && helperName !== 'Unassigned' && helperName !== 'None') {
        const helperMember = this.fleetStore.getCrewByName(helperName);
        if (helperMember) {
          await this.fleetStore.updateCrewMember(helperMember.id, { status: 'Active' });
        }
      }
    } else if (status === 'DISPATCHED' || status === 'IN_TRANSIT') {
      if (plate) {
        await this.fleetStore.updateTruckStatus(plate, 'In Transit');
      }
      if (driverName && driverName !== 'Unassigned' && driverName !== 'None') {
        const driverMember = this.fleetStore.getCrewByName(driverName);
        if (driverMember) {
          await this.fleetStore.updateCrewMember(driverMember.id, { status: 'In Transit' });
        }
      }
      if (helperName && helperName !== 'Unassigned' && helperName !== 'None') {
        const helperMember = this.fleetStore.getCrewByName(helperName);
        if (helperMember) {
          await this.fleetStore.updateCrewMember(helperMember.id, { status: 'In Transit' });
        }
      }
    }
  }

  async reconcileActiveTripCrewStatuses(): Promise<void> {
    const activeTrips = this.trips().filter(t => t.status === 'DISPATCHED' || t.status === 'IN_TRANSIT');
    for (const t of activeTrips) {
      const plate = t.truck?.plateNumber || t.plateNumber;
      const dName = t.truck?.driver?.name || t.driverName;
      const hName = t.truck?.helper?.name || t.helperName;

      if (plate) {
        const truck = this.fleetStore.getAssetByPlate(plate);
        if (truck && truck.status !== 'In Transit') {
          await this.fleetStore.updateTruckStatus(plate, 'In Transit');
        }
      }
      if (dName && dName !== 'Unassigned' && dName !== 'None') {
        const dMember = this.fleetStore.getCrewByName(dName);
        if (dMember && dMember.status !== 'In Transit') {
          await this.fleetStore.updateCrewMember(dMember.id, { status: 'In Transit' });
        }
      }
      if (hName && hName !== 'Unassigned' && hName !== 'None') {
        const hMember = this.fleetStore.getCrewByName(hName);
        if (hMember && hMember.status !== 'In Transit') {
          await this.fleetStore.updateCrewMember(hMember.id, { status: 'In Transit' });
        }
      }
    }
  }

  async addCOHEntry(tripId: string, entry: COHEntry | Omit<COHEntry, 'id' | 'tripId'>): Promise<COHEntry> {
    const fullEntry: COHEntry = {
      ...entry,
      id: (entry as COHEntry).id || ('coh-' + Date.now() + '-' + Math.random().toString(36).substring(2, 5)),
      tripId,
      timestamp: entry.timestamp || new Date().toISOString()
    };

    const trip = this.getTripById(tripId);
    const current = trip?.cashLedger?.entries || trip?.cohEntries || [];
    const updatedEntries = [...current, fullEntry];
    const totalDebits = updatedEntries
      .filter(e => e.type === 'DEBIT')
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

    const shouldAutoTransition = entry.type === 'DEBIT' && (trip?.status === 'DISPATCHED' || !trip?.status);

    await this.updateTrip(tripId, {
      ...(shouldAutoTransition ? { status: 'IN_TRANSIT' } : {}),
      cohEntries: updatedEntries,
      cost: totalDebits
    });

    return fullEntry;
  }

  async removeCOHEntry(tripId: string, entryId: string): Promise<void> {
    const trip = this.getTripById(tripId);
    if (!trip) return;
    const current = trip.cashLedger?.entries || trip.cohEntries || [];
    const updatedEntries = current.filter(e => e.id !== entryId);
    const totalDebits = updatedEntries
      .filter(e => e.type === 'DEBIT')
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);

    await this.updateTrip(tripId, {
      cohEntries: updatedEntries,
      cost: totalDebits
    });
  }

  async deleteTrip(tripId: string): Promise<void> {
    const trip = this.getTripById(tripId);
    if (trip && (trip.status === 'DISPATCHED' || trip.status === 'IN_TRANSIT')) {
      await this.syncFleetAvailabilityForTripStatus(tripId, 'COMPLETED');
    }
    this.trips.update(list => list.filter(t => t.id !== tripId));
    await this.firestore.deleteDocument('dispatches', tripId);
  }

  isTripOverdue(trip: Trip): boolean {
    if (trip.status === 'PENDING_LIQUIDATION' || trip.status === 'ARRIVED' || (trip.status as any) === 'POD_SUBMITTED' || trip.status === 'FOR_REVIEW' || trip.status === 'COMPLETED' || trip.status === 'BILLED') return false;
    const dateStr = trip.dispatchedDate || trip.dispatchedAt;
    if (!dateStr) return false;
    const dispatched = new Date(dateStr).getTime();
    const now = Date.now();
    const diffHours = (now - dispatched) / (1000 * 60 * 60);
    return diffHours > 48;
  }
}

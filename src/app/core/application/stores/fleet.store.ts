import { Injectable, signal, computed, inject } from '@angular/core';
import { 
  Truck, 
  CrewMember, 
  CrewRole, 
  CrewType, 
  CrewStatus, 
  TruckStatus, 
  MaintenanceRecord,
  CashAdvanceRecord,
  CrewSalaryRecord 
} from '../../models/tms.models';
import { FirestoreAdapterService } from '../../infrastructure/firebase/firestore-adapter.service';

@Injectable({
  providedIn: 'root'
})
export class FleetStore {
  private firestore = inject(FirestoreAdapterService);

  // State Signals (Initialized empty, populated directly from Cloud Firestore)
  readonly trucks = signal<Truck[]>([]);
  readonly fleet = this.trucks; // Alias for backward-compatibility
  readonly crew = signal<CrewMember[]>([]);

  // Loading State Signals
  readonly isLoadingTrucks = signal<boolean>(true);
  readonly isLoadingCrew = signal<boolean>(true);
  readonly isLoading = computed(() => this.isLoadingTrucks() || this.isLoadingCrew());

  // Computed Crew Filters
  readonly drivers = computed(() => 
    this.crew().filter(c => c.role === 'Driver')
  );

  readonly helpers = computed(() => 
    this.crew().filter(c => c.role === 'Helper')
  );

  readonly activeDrivers = computed(() => 
    this.drivers().filter(c => c.status === 'Active')
  );

  readonly activeHelpers = computed(() => 
    this.helpers().filter(c => c.status === 'Active')
  );

  readonly regularCrew = computed(() => 
    this.crew().filter(c => c.type === 'Regular')
  );

  readonly onCallCrew = computed(() => 
    this.crew().filter(c => c.type === 'On-call')
  );

  readonly inTransitCrew = computed(() => 
    this.crew().filter(c => c.status === 'In Transit')
  );

  // Computed Truck Statuses
  readonly availableTrucks = computed(() => 
    this.trucks().filter(f => f.status === 'Available')
  );

  readonly inTransitTrucks = computed(() => 
    this.trucks().filter(f => f.status === 'In Transit')
  );

  readonly maintenanceTrucks = computed(() => 
    this.trucks().filter(f => f.status === 'Maintenance')
  );

  constructor() {
    this.initSync();
  }

  private initSync() {
    // 1. Observe [fleet] / [trucks] in Firestore
    this.firestore.observeCollection<Truck>('fleet', cloudFleet => {
      const normalized = (cloudFleet || []).map(t => {
        const raw = t as any;
        const assignedCrew = t.assignedCrew || {
          driver: { id: 'd-1', name: raw.assignedDriver || 'None', role: 'Driver' as const },
          helper: raw.assignedHelper ? { id: 'h-1', name: raw.assignedHelper, role: 'Helper' as const } : null
        };
        return {
          id: t.id,
          plateNumber: t.plateNumber,
          truckType: t.truckType || raw.truckType || '',
          currentTripNumber: Number(t.currentTripNumber ?? raw.currentTripNumber ?? raw.tripNumber ?? 0),
          tripNumber: Number(t.currentTripNumber ?? raw.currentTripNumber ?? raw.tripNumber ?? 0),
          status: t.status || 'Available',
          tonsCapacity: t.tonsCapacity !== undefined ? t.tonsCapacity : (raw.capacityTons !== undefined ? raw.capacityTons : 0),
          assignedCrew,
          maintenanceLogs: t.maintenanceLogs || [],
          createdAt: t.createdAt || new Date().toISOString(),
          updatedAt: t.updatedAt || new Date().toISOString()
        } as Truck;
      });
      this.trucks.set(normalized);
      this.isLoadingTrucks.set(false);
    }, () => {
      this.isLoadingTrucks.set(false);
    });

    // 2. Observe [crew] in Firestore
    this.firestore.observeCollection<CrewMember>('crew', cloudCrew => {
      const normalized = (cloudCrew || []).map(c => ({
        ...c,
        contactNumber: c.contactNumber || c.phone || '',
        phone: c.contactNumber || c.phone || '',
        dailyRate: c.dailyRate !== undefined ? Number(c.dailyRate) : undefined,
        payoutDayOfMonth: c.payoutDayOfMonth !== undefined ? Number(c.payoutDayOfMonth) : undefined,
        payoutSchedule: c.payoutSchedule || undefined,
        createdAt: c.createdAt || new Date().toISOString(),
        updatedAt: c.updatedAt || new Date().toISOString(),
        cashAdvances: c.cashAdvances || [],
        salaries: c.salaries || []
      }));
      this.crew.set(normalized);
      this.isLoadingCrew.set(false);
    }, () => {
      this.isLoadingCrew.set(false);
    });
  }

  // ─── TRUCK MUTATIONS ──────────────────────────────────────────────────────

  async addTruck(truckData: Partial<Truck>): Promise<Truck> {
    const newId = `trk-${Date.now()}`;
    const tons = Number(truckData.tonsCapacity) || 0;
    const tripNum = Number(truckData.currentTripNumber ?? truckData.tripNumber ?? 0);
    const now = new Date().toISOString();

    const newTruck: Truck = {
      id: newId,
      plateNumber: (truckData.plateNumber || '').trim().toUpperCase(),
      truckType: (truckData.truckType || '').trim(),
      currentTripNumber: tripNum,
      tripNumber: tripNum,
      status: truckData.status || 'Available',
      tonsCapacity: tons,
      assignedCrew: truckData.assignedCrew || {
        driver: { id: 'd-new', name: 'Unassigned', role: 'Driver' },
        helper: null
      },
      maintenanceLogs: truckData.maintenanceLogs || [],
      createdAt: truckData.createdAt || now,
      updatedAt: now
    };

    this.trucks.update(list => [newTruck, ...list]);
    await this.firestore.saveDocument('fleet', newId, newTruck);
    return newTruck;
  }

  async updateTruck(truckId: string, partial: Partial<Truck>): Promise<void> {
    const tons = partial.tonsCapacity !== undefined ? Number(partial.tonsCapacity) : undefined;
    const now = new Date().toISOString();

    this.trucks.update(list => 
      list.map(t => {
        if (t.id === truckId) {
          const updated: Truck = { 
            ...t, 
            ...partial,
            ...(tons !== undefined ? { tonsCapacity: tons } : {}),
            updatedAt: now
          };
          return updated;
        }
        return t;
      })
    );

    const patch: Partial<Truck> = {
      ...partial,
      ...(tons !== undefined ? { tonsCapacity: tons } : {}),
      updatedAt: now
    };
    await this.firestore.updateDocument('fleet', truckId, patch);
  }

  async deleteTruck(truckId: string): Promise<void> {
    this.trucks.update(list => list.filter(f => f.id !== truckId));
    await this.firestore.deleteDocument('fleet', truckId);
  }

  async unassignCrewMemberFromTrucks(memberName: string): Promise<void> {
    if (!memberName) return;
    const cleanName = memberName.trim().toLowerCase();
    
    const affectedTrucks = this.trucks().filter(t => {
      const dName = t.assignedCrew?.driver?.name?.trim().toLowerCase();
      const hName = t.assignedCrew?.helper?.name?.trim().toLowerCase();
      return dName === cleanName || hName === cleanName;
    });

    const defaultDriver = { id: 'd-none', name: 'None', role: 'Driver' as const };

    for (const truck of affectedTrucks) {
      const isDriver = truck.assignedCrew?.driver?.name?.trim().toLowerCase() === cleanName;
      const isHelper = truck.assignedCrew?.helper?.name?.trim().toLowerCase() === cleanName;

      const currentDriver = truck.assignedCrew?.driver || defaultDriver;
      const currentHelper = truck.assignedCrew?.helper || null;

      const updatedCrew = {
        driver: isDriver ? defaultDriver : currentDriver,
        helper: isHelper ? null : currentHelper
      };

      await this.updateTruck(truck.id, { assignedCrew: updatedCrew });
    }
  }

  getAssetByPlate(plateNumber: string): Truck | undefined {
    return this.trucks().find(f => f.plateNumber.trim().toUpperCase() === plateNumber.trim().toUpperCase());
  }

  async updateTruckStatus(plateNumber: string, status: TruckStatus): Promise<void> {
    const asset = this.getAssetByPlate(plateNumber);
    if (asset) {
      await this.updateTruck(asset.id, { status });
    }
  }

  async addMaintenanceLog(truckId: string, log: Omit<MaintenanceRecord, 'id'>): Promise<MaintenanceRecord> {
    const newLog: MaintenanceRecord = {
      ...log,
      id: `mnt_${Date.now()}_${log.date || new Date().toISOString().split('T')[0]}`
    };

    let updatedLogs: MaintenanceRecord[] = [];
    this.trucks.update(list =>
      list.map(t => {
        if (t.id === truckId) {
          updatedLogs = [newLog, ...(t.maintenanceLogs || [])];
          return { ...t, maintenanceLogs: updatedLogs };
        }
        return t;
      })
    );

    await this.firestore.updateDocument('fleet', truckId, { maintenanceLogs: updatedLogs });
    return newLog;
  }

  // ─── CREW MEMBER MUTATIONS ────────────────────────────────────────────────

  async addCrewMember(member: Partial<CrewMember>): Promise<CrewMember> {
    const prefix = member.role === 'Driver' ? 'crew-d' : 'crew-h';
    const newId = `${prefix}-${Date.now()}`;
    const now = new Date().toISOString();
    
    const newMember: CrewMember = {
      id: newId,
      name: member.name || 'New Crew Member',
      role: member.role || 'Driver',
      type: member.type || 'Regular',
      status: member.status || 'Active',
      contactNumber: member.contactNumber || member.phone || '',
      phone: member.contactNumber || member.phone || '',
      email: member.email || '',
      password: member.password || '',
      ...(member.dailyRate !== undefined && member.dailyRate !== null ? { dailyRate: Number(member.dailyRate) } : {}),
      ...(member.payoutDayOfMonth !== undefined && member.payoutDayOfMonth !== null ? { payoutDayOfMonth: Number(member.payoutDayOfMonth) } : {}),
      ...(member.payoutSchedule ? { payoutSchedule: member.payoutSchedule } : {}),
      createdAt: member.createdAt || now,
      updatedAt: now,
      cashAdvances: member.cashAdvances || [],
      salaries: member.salaries || []
    };

    this.crew.update(list => [newMember, ...list]);
    await this.firestore.saveDocument('crew', newId, newMember);
    return newMember;
  }

  async updateCrewMember(memberId: string, partial: Partial<CrewMember>): Promise<void> {
    const now = new Date().toISOString();
    const cleanPartial = {
      ...partial,
      ...(partial.contactNumber ? { phone: partial.contactNumber } : {}),
      ...(partial.phone ? { contactNumber: partial.phone } : {}),
      ...(partial.dailyRate !== undefined ? { dailyRate: Number(partial.dailyRate) || 0 } : {}),
      ...(partial.payoutDayOfMonth !== undefined ? { payoutDayOfMonth: Number(partial.payoutDayOfMonth) || 20 } : {}),
      updatedAt: now
    };

    this.crew.update(list => 
      list.map(c => c.id === memberId ? { ...c, ...cleanPartial } : c)
    );
    await this.firestore.updateDocument('crew', memberId, cleanPartial);
  }

  async deleteCrewMember(memberId: string): Promise<void> {
    this.crew.update(list => list.filter(c => c.id !== memberId));
    await this.firestore.deleteDocument('crew', memberId);
  }

  getCrewByName(name: string): CrewMember | undefined {
    return this.crew().find(c => c.name.trim().toLowerCase() === name.trim().toLowerCase());
  }

  static computeRemainingCA(ca: CashAdvanceRecord): number {
    if (!ca || ca.status === 'DEDUCTED' || ca.status === 'PAID') return 0;
    if (ca.remainingBalance !== undefined && ca.remainingBalance !== null) {
      return Math.max(0, Math.round(Number(ca.remainingBalance) * 100) / 100);
    }
    const orig = Number(ca.amount) || 0;
    const ded = Number(ca.deductedAmount) || 0;
    return Math.max(0, Math.round((orig - ded) * 100) / 100);
  }

  async addCashAdvance(crewId: string, record: Omit<CashAdvanceRecord, 'id'>): Promise<CashAdvanceRecord> {
    const cleanAmount = Math.max(0, Math.round((Number(record.amount) || 0) * 100) / 100);
    const newRecord: CashAdvanceRecord = {
      id: `ca_${Date.now()}_${record.date}`,
      amount: cleanAmount,
      deductedAmount: 0,
      remainingBalance: cleanAmount,
      date: record.date,
      reason: record.reason || 'Personal cash advance',
      status: record.status || 'UNPAID',
      ...(record.channel ? { channel: record.channel } : {}),
      ...(record.referenceNumber ? { referenceNumber: record.referenceNumber } : {}),
      ...(record.deductedOnTripNumber ? { deductedOnTripNumber: record.deductedOnTripNumber } : {})
    };

    let updatedList: CashAdvanceRecord[] = [];
    this.crew.update(list =>
      list.map(c => {
        if (c.id === crewId) {
          updatedList = [newRecord, ...(c.cashAdvances || [])];
          return { ...c, cashAdvances: updatedList };
        }
        return c;
      })
    );

    await this.firestore.updateDocument('crew', crewId, { cashAdvances: updatedList });
    return newRecord;
  }

  async removeCashAdvanceByTrip(crewId: string, tripRef: string, amount: number): Promise<void> {
    let updatedList: CashAdvanceRecord[] = [];
    this.crew.update(list =>
      list.map(c => {
        if (c.id === crewId) {
          let removed = false;
          updatedList = (c.cashAdvances || []).filter(ca => {
            if (!removed && ca.deductedOnTripNumber === tripRef && Number(ca.amount) === Number(amount)) {
              removed = true;
              return false;
            }
            return true;
          });
          return { ...c, cashAdvances: updatedList };
        }
        return c;
      })
    );
    await this.firestore.updateDocument('crew', crewId, { cashAdvances: updatedList });
  }

  async recordSalaryPayment(crewId: string, record: Omit<CrewSalaryRecord, 'id'>): Promise<CrewSalaryRecord> {
    const cleanRecord: CrewSalaryRecord = {
      id: `sal_${Date.now()}_${record.date}`,
      tripNumber: record.tripNumber,
      grossPay: Math.round((Number(record.grossPay) || 0) * 100) / 100,
      caDeduction: Math.round((Number(record.caDeduction) || 0) * 100) / 100,
      amount: Math.round((Number(record.amount) || 0) * 100) / 100,
      status: record.status || 'PAID',
      date: record.date,
      ...(record.tloNumber ? { tloNumber: record.tloNumber } : {}),
      ...(record.tripIds && record.tripIds.length > 0 ? { tripIds: record.tripIds } : {}),
      ...(record.periodLabel ? { periodLabel: record.periodLabel } : {}),
      ...(record.periodFrom ? { periodFrom: record.periodFrom } : {}),
      ...(record.periodTo ? { periodTo: record.periodTo } : {}),
      ...(record.payoutChannel ? { payoutChannel: record.payoutChannel } : {}),
      ...(record.referenceNumber ? { referenceNumber: record.referenceNumber } : {}),
      ...(record.notes ? { notes: record.notes } : {}),
      ...(record.receiptImage ? { receiptImage: record.receiptImage } : {})
    };

    let updatedSalaries: CrewSalaryRecord[] = [];
    let updatedCashAdvances: CashAdvanceRecord[] = [];
    const now = new Date().toISOString();

    this.crew.update(list =>
      list.map(c => {
        if (c.id === crewId) {
          updatedSalaries = [cleanRecord, ...(c.salaries || [])];
          const currentCAs = [...(c.cashAdvances || [])];

          // Apply FIFO Cash Advance deduction (oldest unpaid/partial CA first)
          let toDeduct = cleanRecord.caDeduction;
          if (toDeduct > 0 && currentCAs.length > 0) {
            const activeIndices = currentCAs
              .map((ca, index) => ({ ca, index }))
              .filter(({ ca }) => FleetStore.computeRemainingCA(ca) > 0)
              .sort((a, b) => (a.ca.date || '').localeCompare(b.ca.date || ''));

            for (const { index } of activeIndices) {
              if (toDeduct <= 0) break;
              const target = currentCAs[index];
              const avail = FleetStore.computeRemainingCA(target);
              const applied = Math.round(Math.min(avail, toDeduct) * 100) / 100;
              const prevDeducted = Number(target.deductedAmount) || 0;
              const newDeducted = Math.round((prevDeducted + applied) * 100) / 100;
              const origAmount = Number(target.amount) || 0;
              const newRemaining = Math.max(0, Math.round((origAmount - newDeducted) * 100) / 100);

              currentCAs[index] = {
                ...target,
                deductedAmount: newDeducted,
                remainingBalance: newRemaining,
                status: newRemaining <= 0 ? 'DEDUCTED' : 'PARTIAL',
                lastDeductedDate: cleanRecord.date,
                ...(cleanRecord.tripNumber ? { deductedOnTripNumber: cleanRecord.tripNumber } : {})
              };

              toDeduct = Math.max(0, Math.round((toDeduct - applied) * 100) / 100);
            }
          }

          updatedCashAdvances = currentCAs;
          return {
            ...c,
            salaries: updatedSalaries,
            cashAdvances: updatedCashAdvances,
            updatedAt: now
          };
        }
        return c;
      })
    );

    await this.firestore.updateDocument('crew', crewId, {
      salaries: updatedSalaries,
      cashAdvances: updatedCashAdvances,
      updatedAt: now
    });
    return cleanRecord;
  }

  getDriverCOHBalance(driverIdOrName: string): { amount: number; type: 'OVERAGE' | 'SHORTAGE' | 'BALANCED'; lastTripId?: string; lastTloNumber?: string } | null {
    if (!driverIdOrName) return null;
    const driver = this.crew().find(c => 
      c.id === driverIdOrName || 
      c.name.trim().toLowerCase() === driverIdOrName.trim().toLowerCase()
    );
    if (!driver || driver.currentCOHBalance === undefined || driver.currentCOHBalance === null || Number(driver.currentCOHBalance) === 0) {
      return null;
    }
    const amt = Math.abs(Number(driver.currentCOHBalance));
    if (amt === 0) return null;
    const type = driver.cohBalanceType || (driver.currentCOHBalance > 0 ? 'OVERAGE' : (driver.currentCOHBalance < 0 ? 'SHORTAGE' : 'BALANCED'));
    return {
      amount: amt,
      type,
      lastTripId: driver.lastTripId,
      lastTloNumber: driver.lastTloNumber
    };
  }

  async clearDriverCOHBalance(driverIdOrName: string): Promise<void> {
    await this.updateDriverCOHBalance(driverIdOrName, 0, 'BALANCED', '', '');
  }

  async updateDriverCOHBalance(
    driverIdOrName: string, 
    balance: number, 
    type: 'OVERAGE' | 'SHORTAGE' | 'BALANCED', 
    tripId?: string, 
    tloNumber?: string
  ): Promise<void> {
    const driver = this.crew().find(c => 
      c.id === driverIdOrName || 
      c.name.trim().toLowerCase() === driverIdOrName.trim().toLowerCase()
    );
    if (!driver) return;

    const now = new Date().toISOString();
    const updates: Partial<CrewMember> = {
      currentCOHBalance: balance,
      cohBalanceType: type,
      lastTripId: tripId,
      lastTloNumber: tloNumber,
      lastSettledDate: now,
      updatedAt: now
    };

    this.crew.update(list =>
      list.map(c => c.id === driver.id ? { ...c, ...updates } : c)
    );
    await this.firestore.updateDocument('crew', driver.id, updates);
  }
}

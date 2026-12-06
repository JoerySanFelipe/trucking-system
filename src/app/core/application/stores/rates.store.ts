import { Injectable, inject, signal, computed } from '@angular/core';
import { RouteRateRecord } from '../../models/rate.models';
import { FirestoreAdapterService } from '../../infrastructure/firebase/firestore-adapter.service';

export const DEFAULT_MASTER_ROUTES: RouteRateRecord[] = [
  {
    id: 'route-subic-pulilan',
    origin: 'Subic Port',
    destination: 'Cargill Pulilan Feeds Mill',
    rateType: 'PER_TON',
    baseRate: 1100,
    driverSalary: 2500,
    routeTag: 'FRONTLOAD',
    minTonnage: 10,
    maxTonnage: 40,
    description: '₱1,100.00 / ton (Short-haul feeds delivery)',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'route-pulilan-iloilo',
    origin: 'Cargill Pulilan Feeds Mill',
    destination: 'Cargill Iloilo Facility',
    rateType: 'FLAT_RATE',
    baseRate: 144000,
    driverSalary: 15000,
    routeTag: 'FRONTLOAD',
    description: '₱144,000.00 Flat rate (Long-haul Visayas run)',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  },
  {
    id: 'route-iloilo-manila',
    origin: 'Cargill Iloilo Facility',
    destination: 'Manila Container Terminal',
    rateType: 'FLAT_RATE',
    baseRate: 95500,
    driverSalary: 10000,
    routeTag: 'BACKLOAD',
    description: '₱95,500.00 Flat rate (Port return backhaul)',
    isActive: true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
];

@Injectable({
  providedIn: 'root'
})
export class RatesStore {
  private firestore = inject(FirestoreAdapterService);

  readonly routes = signal<RouteRateRecord[]>([]);
  readonly isLoading = signal<boolean>(true);

  readonly activeRoutes = computed(() => 
    this.routes().filter(r => r.isActive)
  );

  constructor() {
    this.initLiveSync();
  }

  private initLiveSync() {
    this.firestore.observeCollection<RouteRateRecord>('routes', async cloudRoutes => {
      if (!cloudRoutes || cloudRoutes.length === 0) {
        // Seed default routes if Firestore collection is empty
        for (const def of DEFAULT_MASTER_ROUTES) {
          await this.firestore.saveDocument('routes', def.id, def);
        }
        this.routes.set(DEFAULT_MASTER_ROUTES);
      } else {
        const sorted = [...cloudRoutes].sort((a, b) => {
          const timeA = new Date(a.updatedAt || a.createdAt || 0).getTime();
          const timeB = new Date(b.updatedAt || b.createdAt || 0).getTime();
          return timeB - timeA;
        });
        this.routes.set(sorted);
      }
      this.isLoading.set(false);
    }, () => {
      this.routes.set(DEFAULT_MASTER_ROUTES);
      this.isLoading.set(false);
    });
  }

  async addRoute(routeData: Omit<RouteRateRecord, 'id' | 'createdAt' | 'updatedAt'>): Promise<RouteRateRecord> {
    const cleanOrigin = routeData.origin.trim().toLowerCase().replace(/[^a-z0-9]/g, '-');
    const cleanDest = routeData.destination.trim().toLowerCase().replace(/[^a-z0-9]/g, '-');
    const newId = `route-${cleanOrigin}-${cleanDest}-${Date.now()}`;
    const now = new Date().toISOString();

    const newRoute: RouteRateRecord = {
      ...routeData,
      id: newId,
      origin: routeData.origin.trim(),
      destination: routeData.destination.trim(),
      baseRate: Number(routeData.baseRate) || 0,
      driverSalary: Number(routeData.driverSalary) || 0,
      isActive: routeData.isActive ?? true,
      createdAt: now,
      updatedAt: now
    };

    this.routes.update(list => [newRoute, ...list]);
    await this.firestore.saveDocument('routes', newId, newRoute);
    return newRoute;
  }

  async updateRoute(routeId: string, partial: Partial<RouteRateRecord>): Promise<void> {
    const now = new Date().toISOString();
    const cleanPartial = {
      ...partial,
      ...(partial.origin ? { origin: partial.origin.trim() } : {}),
      ...(partial.destination ? { destination: partial.destination.trim() } : {}),
      ...(partial.baseRate !== undefined ? { baseRate: Number(partial.baseRate) || 0 } : {}),
      ...(partial.driverSalary !== undefined ? { driverSalary: Number(partial.driverSalary) || 0 } : {}),
      updatedAt: now
    };

    this.routes.update(list =>
      list.map(r => r.id === routeId ? { ...r, ...cleanPartial } : r)
    );
    await this.firestore.updateDocument('routes', routeId, cleanPartial);
  }

  async deleteRoute(routeId: string): Promise<void> {
    this.routes.update(list => list.filter(r => r.id !== routeId));
    await this.firestore.deleteDocument('routes', routeId);
  }

  /**
   * Flexible, case-insensitive origin & destination route finder
   */
  findRoute(origin?: string, destination?: string): RouteRateRecord | undefined {
    if (!origin || !destination) return undefined;
    const cleanOrig = origin.trim().toLowerCase();
    const cleanDest = destination.trim().toLowerCase();

    return this.routes().find(r => {
      const targetOrig = r.origin.toLowerCase();
      const matchOrigin = targetOrig === cleanOrig ||
        (cleanOrig.includes('subic') && targetOrig.includes('subic')) ||
        (cleanOrig.includes('pulilan') && targetOrig.includes('pulilan')) ||
        (cleanOrig.includes('iloilo') && targetOrig.includes('iloilo'));

      const targetDest = r.destination.toLowerCase();
      const matchDest = targetDest === cleanDest ||
        (cleanDest.includes('manila') && targetDest.includes('manila')) ||
        (cleanDest.includes('pulilan') && targetDest.includes('pulilan')) ||
        (cleanDest.includes('iloilo') && targetDest.includes('iloilo'));
      return matchOrigin && matchDest;
    });
  }
}


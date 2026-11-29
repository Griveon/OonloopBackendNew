import axios from "axios";
import {
    DISTANCE_CALCULATION_METHOD,
} from "../constants/manualdelivery.constants.js";
import type { IManualDeliveryDistance } from "../interfaces/manualdelivery.interface.js";

export interface ICoordinates {
    latitude: number;
    longitude: number;
}

export interface INullableCoordinates {
    latitude?: number | null | undefined;
    longitude?: number | null | undefined;
}

export class ManualDeliveryDistanceService {
    /**
     * Checks if coordinates are valid numerical latitude and longitude.
     */
    isValidCoordinate(lat: unknown, lng: unknown): boolean {
        if (typeof lat !== "number" || typeof lng !== "number") {
            return false;
        }

        if (Number.isNaN(lat) || Number.isNaN(lng)) {
            return false;
        }

        // Standard geographical boundaries
        if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
            return false;
        }

        // Reject default placeholder [0, 0] unless specifically valid
        if (lat === 0 && lng === 0) {
            return false;
        }

        return true;
    }

    /**
     * Calculates the great-circle distance between two points using the Haversine formula.
     * Returns distance in meters.
     */
    calculateHaversineDistanceMeters(
        pointA: ICoordinates,
        pointB: ICoordinates
    ): number {
        const EARTH_RADIUS_METERS = 6371000;

        const dLat = ((pointB.latitude - pointA.latitude) * Math.PI) / 180;
        const dLng = ((pointB.longitude - pointA.longitude) * Math.PI) / 180;

        const lat1 = (pointA.latitude * Math.PI) / 180;
        const lat2 = (pointB.latitude * Math.PI) / 180;

        const a =
            Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1) *
                Math.cos(lat2) *
                Math.sin(dLng / 2) *
                Math.sin(dLng / 2);

        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

        return EARTH_RADIUS_METERS * c;
    }

    /**
     * Attempts to query a road routing provider (Google Maps first priority, then OSRM).
     * Returns meters if successful, or null if unconfigured/failed.
     */
    /**
     * Attempts to query a road routing provider (Google Maps first priority, then OSRM).
     * Optimizes route calculation to select the SHORTEST physical road route:
     * 1. Evaluates TWO_WHEELER (motorcycle/scooter) and DRIVE modes in parallel.
     * 2. Requests alternative routes (computeAlternativeRoutes / alternatives=true).
     * 3. Calculates the minimum distance across all alternative routes.
     * Returns meters if successful, or null if unconfigured/failed.
     */
    async calculateRoadDistanceMeters(
        origin: ICoordinates,
        destination: ICoordinates
    ): Promise<{ meters: number; provider: string } | null> {
        // 1. FIRST PRIORITY: Google Maps APIs
        const googleApiKey = process.env.GOOGLE_MAPS_API_KEY;

        if (googleApiKey) {
            // 1a. Try Google Routes API (Modern, recommended by Google for new projects)
            // Queries both TWO_WHEELER (motorcycle) and DRIVE modes with computeAlternativeRoutes: true
            try {
                const routesUrl = `https://routes.googleapis.com/directions/v2:computeRoutes?key=${encodeURIComponent(googleApiKey)}`;

                const fetchRoutesForMode = async (travelMode: "TWO_WHEELER" | "DRIVE") => {
                    const response = await axios.post(
                        routesUrl,
                        {
                            origin: {
                                location: {
                                    latLng: {
                                        latitude: origin.latitude,
                                        longitude: origin.longitude,
                                    },
                                },
                            },
                            destination: {
                                location: {
                                    latLng: {
                                        latitude: destination.latitude,
                                        longitude: destination.longitude,
                                    },
                                },
                            },
                            travelMode,
                            routingPreference: "TRAFFIC_UNAWARE",
                            computeAlternativeRoutes: true,
                        },
                        {
                            headers: {
                                "Content-Type": "application/json",
                                "X-Goog-Api-Key": googleApiKey,
                                "X-Goog-FieldMask": "routes.distanceMeters",
                            },
                            timeout: 3500,
                        }
                    );
                    return response.data?.routes || [];
                };

                // Query TWO_WHEELER and DRIVE concurrently to find the shortest possible road distance
                const [twoWheelerResult, driveResult] = await Promise.allSettled([
                    fetchRoutesForMode("TWO_WHEELER"),
                    fetchRoutesForMode("DRIVE"),
                ]);

                const candidateDistances: number[] = [];

                if (twoWheelerResult.status === "fulfilled" && Array.isArray(twoWheelerResult.value)) {
                    for (const r of twoWheelerResult.value) {
                        if (typeof r?.distanceMeters === "number" && r.distanceMeters >= 0) {
                            candidateDistances.push(r.distanceMeters);
                        }
                    }
                }

                if (driveResult.status === "fulfilled" && Array.isArray(driveResult.value)) {
                    for (const r of driveResult.value) {
                        if (typeof r?.distanceMeters === "number" && r.distanceMeters >= 0) {
                            candidateDistances.push(r.distanceMeters);
                        }
                    }
                }

                if (candidateDistances.length > 0) {
                    const shortestMeters = Math.min(...candidateDistances);
                    return {
                        meters: Math.round(shortestMeters),
                        provider: "google_routes",
                    };
                }
            } catch (err: any) {
                const errMsg =
                    err.response?.data?.error?.message || err.message;
                if (errMsg && !errMsg.includes("timeout")) {
                    console.warn(
                        `[ManualDeliveryDistanceService] Google Routes API warning: ${errMsg}`
                    );
                }
            }

            // 1b. Try Google Directions API (with alternatives=true & both two_wheeler and driving modes)
            try {
                const fetchDirections = async (mode: "two_wheeler" | "driving") => {
                    const url = `https://maps.googleapis.com/maps/api/directions/json?origin=${origin.latitude},${origin.longitude}&destination=${destination.latitude},${destination.longitude}&mode=${mode}&alternatives=true&key=${googleApiKey}`;
                    const res = await axios.get(url, { timeout: 3500 });
                    return res.data;
                };

                const [twoWheelerDir, drivingDir] = await Promise.allSettled([
                    fetchDirections("two_wheeler"),
                    fetchDirections("driving"),
                ]);

                const candidateDistances: number[] = [];

                const collectDistancesFromDirections = (data: any) => {
                    if (data?.status === "OK" && Array.isArray(data.routes)) {
                        for (const route of data.routes) {
                            for (const leg of route.legs || []) {
                                if (typeof leg.distance?.value === "number" && leg.distance.value >= 0) {
                                    candidateDistances.push(leg.distance.value);
                                }
                            }
                        }
                    }
                };

                if (twoWheelerDir.status === "fulfilled") {
                    collectDistancesFromDirections(twoWheelerDir.value);
                }
                if (drivingDir.status === "fulfilled") {
                    collectDistancesFromDirections(drivingDir.value);
                }

                if (candidateDistances.length > 0) {
                    const shortestMeters = Math.min(...candidateDistances);
                    return {
                        meters: Math.round(shortestMeters),
                        provider: "google_directions",
                    };
                }
            } catch (err: any) {
                // Silently fall through to next fallback
            }

            // 1c. Try Google Distance Matrix API (with both two_wheeler and driving modes)
            try {
                const fetchMatrix = async (mode: "two_wheeler" | "driving") => {
                    const url = `https://maps.googleapis.com/maps/api/distancematrix/json?origins=${origin.latitude},${origin.longitude}&destinations=${destination.latitude},${destination.longitude}&mode=${mode}&key=${googleApiKey}`;
                    const res = await axios.get(url, { timeout: 3500 });
                    return res.data;
                };

                const [twoWheelerMat, drivingMat] = await Promise.allSettled([
                    fetchMatrix("two_wheeler"),
                    fetchMatrix("driving"),
                ]);

                const candidateDistances: number[] = [];

                const collectFromMatrix = (data: any) => {
                    if (data?.status === "OK") {
                        const elem = data?.rows?.[0]?.elements?.[0];
                        if (elem && elem.status === "OK" && typeof elem.distance?.value === "number") {
                            candidateDistances.push(elem.distance.value);
                        }
                    }
                };

                if (twoWheelerMat.status === "fulfilled") {
                    collectFromMatrix(twoWheelerMat.value);
                }
                if (drivingMat.status === "fulfilled") {
                    collectFromMatrix(drivingMat.value);
                }

                if (candidateDistances.length > 0) {
                    const shortestMeters = Math.min(...candidateDistances);
                    return {
                        meters: Math.round(shortestMeters),
                        provider: "google_distance_matrix",
                    };
                }
            } catch (err: any) {
                // Silently fall through to next fallback
            }
        }

        // 2. SECOND PRIORITY: OSRM / Custom Routing API if configured
        const osrmBaseUrl =
            process.env.ROUTING_API_URL || process.env.OSRM_ROUTING_URL;

        if (osrmBaseUrl) {
            try {
                // OSRM with alternatives=true to find the shortest route
                const url = `${osrmBaseUrl.replace(/\/$/, "")}/route/v1/driving/${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}?overview=false&alternatives=true`;
                const response = await axios.get(url, { timeout: 3500 });

                if (
                    response.data &&
                    response.data.routes &&
                    Array.isArray(response.data.routes) &&
                    response.data.routes.length > 0
                ) {
                    const distances = response.data.routes
                        .map((r: any) => r.distance)
                        .filter((d: any) => typeof d === "number" && d >= 0);

                    if (distances.length > 0) {
                        const shortestMeters = Math.min(...distances);
                        return {
                            meters: Math.round(shortestMeters),
                            provider: "osrm",
                        };
                    }
                }
            } catch (err: any) {
                // Silently fall through to fallback
            }
        }

        return null;
    }

    /**
     * Primary distance calculation method:
     * 1. Validates coordinate presence & validity.
     * 2. Tries road routing provider first.
     * 3. Falls back to Haversine straight-line calculation.
     * 4. Returns structured distance result or null fields if coordinates are missing.
     */
    async calculateDistance(
        pickup?: INullableCoordinates | null,
        dropoff?: INullableCoordinates | null
    ): Promise<IManualDeliveryDistance> {
        const nullResult: IManualDeliveryDistance = {
            valueKm: null,
            valueMeters: null,
            calculationMethod: null,
            provider: null,
            calculatedAt: null,
        };

        if (!pickup || !dropoff) {
            return nullResult;
        }

        if (
            !this.isValidCoordinate(pickup.latitude, pickup.longitude) ||
            !this.isValidCoordinate(dropoff.latitude, dropoff.longitude)
        ) {
            return nullResult;
        }

        const validPickup: ICoordinates = {
            latitude: pickup.latitude as number,
            longitude: pickup.longitude as number,
        };

        const validDropoff: ICoordinates = {
            latitude: dropoff.latitude as number,
            longitude: dropoff.longitude as number,
        };

        // Preferred: Road distance
        try {
            const roadResult = await this.calculateRoadDistanceMeters(
                validPickup,
                validDropoff
            );

            if (roadResult && roadResult.meters >= 0) {
                const valueMeters = roadResult.meters;
                const valueKm = Math.round((valueMeters / 1000) * 100) / 100;

                return {
                    valueKm,
                    valueMeters,
                    calculationMethod: DISTANCE_CALCULATION_METHOD.ROAD,
                    provider: roadResult.provider,
                    calculatedAt: new Date(),
                };
            }
        } catch {
            // Road distance failed; proceed to Haversine fallback
        }

        // Fallback: Haversine straight-line distance
        const straightMeters = Math.round(
            this.calculateHaversineDistanceMeters(validPickup, validDropoff)
        );
        const straightKm = Math.round((straightMeters / 1000) * 100) / 100;

        return {
            valueKm: straightKm,
            valueMeters: straightMeters,
            calculationMethod: DISTANCE_CALCULATION_METHOD.STRAIGHT_LINE,
            provider: "haversine",
            calculatedAt: new Date(),
        };
    }
}

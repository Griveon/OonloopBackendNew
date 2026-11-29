import { Types } from "mongoose";
import { ManualDeliveryRepository } from "../repositories/manualdelivery.repository.js";
import { ManualDeliveryDistanceService } from "./manualdelivery-distance.service.js";
import { ManualDeliveryMapLinkService } from "./manualdelivery-maplink.service.js";
import { ManualDeliveryWhatsAppService } from "./manualdelivery-whatsapp.service.js";
import { ManualDeliveryNotificationService } from "./manualdelivery-notification.service.js";
import { AppError, BadRequestException } from "../../../utils/appError.js";
import {
    MANUAL_DELIVERY_STATUS,
    MANUAL_DELIVERY_PAYMENT_STATUS,
    MANUAL_DELIVERY_SOURCE,
    STATUS_DISPLAY_TITLES,
    TERMINAL_STATUSES,
    EDITABLE_STATUSES,
    calculateManualDeliveryPricing,
    MANUAL_DELIVERY_MAX_DISTANCE_KM,
    MANUAL_DELIVERY_DISTANCE_EXCEEDED_MESSAGE,
    type ManualDeliveryStatus,
} from "../constants/manualdelivery.constants.js";
import type {
    IManualDelivery,
    IManualDeliveryFilter,
    IPaginationOptions,
} from "../interfaces/manualdelivery.interface.js";

export class ManualDeliveryService {
    private repo = new ManualDeliveryRepository();
    private distanceService = new ManualDeliveryDistanceService();
    private mapLinkService = new ManualDeliveryMapLinkService();
    private whatsappService = new ManualDeliveryWhatsAppService();
    private notificationService = new ManualDeliveryNotificationService();

    /**
     * Checks if a user has admin privileges.
     */
    private isUserAdmin(user: any): boolean {
        if (!user) return false;
        return (
            user.role === "admin" ||
            (Array.isArray(user.roles) && user.roles.includes("admin"))
        );
    }

    /**
     * Extracts coordinates from address fields or geoPoint.
     */
    private extractCoordinates(address: any): {
        latitude: number | null;
        longitude: number | null;
    } {
        let lat: number | null = null;
        let lng: number | null = null;

        if (address?.latitude !== undefined && address?.latitude !== null && address?.latitude !== "") {
            const parsed = Number(address.latitude);
            if (!Number.isNaN(parsed)) lat = parsed;
        } else if (address?.lat !== undefined && address?.lat !== null && address?.lat !== "") {
            const parsed = Number(address.lat);
            if (!Number.isNaN(parsed)) lat = parsed;
        }

        if (address?.longitude !== undefined && address?.longitude !== null && address?.longitude !== "") {
            const parsed = Number(address.longitude);
            if (!Number.isNaN(parsed)) lng = parsed;
        } else if (address?.lng !== undefined && address?.lng !== null && address?.lng !== "") {
            const parsed = Number(address.lng);
            if (!Number.isNaN(parsed)) lng = parsed;
        } else if (address?.long !== undefined && address?.long !== null && address?.long !== "") {
            const parsed = Number(address.long);
            if (!Number.isNaN(parsed)) lng = parsed;
        }

        // Nested location.lat and location.lng (used by UserProfile addresses schema)
        if (
            lat === null &&
            address?.location?.lat !== undefined &&
            address?.location?.lat !== null &&
            address?.location?.lat !== ""
        ) {
            const parsed = Number(address.location.lat);
            if (!Number.isNaN(parsed)) lat = parsed;
        }
        if (
            lng === null &&
            address?.location?.lng !== undefined &&
            address?.location?.lng !== null &&
            address?.location?.lng !== ""
        ) {
            const parsed = Number(address.location.lng);
            if (!Number.isNaN(parsed)) lng = parsed;
        }

        // If coordinates array exists: [lng, lat]
        if (
            (lat === null || lng === null) &&
            Array.isArray(address?.location?.coordinates) &&
            address.location.coordinates.length === 2
        ) {
            lng = Number(address.location.coordinates[0]);
            lat = Number(address.location.coordinates[1]);
        } else if (
            (lat === null || lng === null) &&
            Array.isArray(address?.coordinates) &&
            address.coordinates.length === 2
        ) {
            lng = Number(address.coordinates[0]);
            lat = Number(address.coordinates[1]);
        }

        if (this.distanceService.isValidCoordinate(lat, lng)) {
            return { latitude: lat, longitude: lng };
        }

        return { latitude: null, longitude: null };
    }

    /**
     * Fetches the authenticated vendor's registered store pickup address or default address from addresses model.
     */
    async getDefaultPickupAddress(
        userId: string,
        targetVendorUserId?: string | undefined,
        destinationCoords?: { latitude?: number | null | undefined; longitude?: number | null | undefined } | undefined
    ) {
        const targetId = targetVendorUserId || userId;
        if (!targetId) {
            throw new AppError("Authentication required", 401);
        }

        const [vendorProfile, userProfile, user] = await Promise.all([
            this.repo.findVendorProfileByUserId(targetId),
            (this.repo as any).findUserProfileByUserId
                ? (this.repo as any).findUserProfileByUserId(targetId)
                : null,
            this.repo.findUserById(targetId),
        ]);

        // 1. Resolve address from VendorProfile model
        const storeAddress =
            (vendorProfile as any)?.pickupAddress ||
            vendorProfile?.storeLocationAddress;
        const storeCoords = storeAddress
            ? this.extractCoordinates(storeAddress)
            : { latitude: null, longitude: null };

        // 2. Resolve address from UserProfile addresses model
        const addresses: any[] = (userProfile as any)?.addresses || [];
        const defaultUserAddr =
            addresses.find((a: any) => a.isDefault) ||
            addresses[0] ||
            null;
        const userAddrCoords = defaultUserAddr
            ? this.extractCoordinates(defaultUserAddr)
            : { latitude: null, longitude: null };

        // 3. If neither vendor profile nor user addresses exist, throw 404
        if (!storeAddress && !defaultUserAddr) {
            throw new AppError(
                "Vendor profile not found for this user account",
                404
            );
        }

        // 4. Determine which address to use as the pickup address
        let chosenAddr: any = null;
        let chosenCoords = { latitude: null as number | null, longitude: null as number | null };
        let source: "vendor_store" | "vendor_pickup_address" | "user_default_address" | "user_saved_address" = "vendor_store";

        const hasStoreCoords = storeCoords.latitude !== null && storeCoords.longitude !== null;
        const hasUserCoords = userAddrCoords.latitude !== null && userAddrCoords.longitude !== null;

        if (hasStoreCoords && hasUserCoords && destinationCoords?.latitude && destinationCoords?.longitude) {
            // Both have coordinates: if destination coordinates are known, check proximity
            const destLat = destinationCoords.latitude;
            const destLng = destinationCoords.longitude;
            const storeDist =
                this.distanceService.calculateHaversineDistanceMeters(
                    { latitude: storeCoords.latitude!, longitude: storeCoords.longitude! },
                    { latitude: destLat, longitude: destLng }
                ) / 1000;
            const userDist =
                this.distanceService.calculateHaversineDistanceMeters(
                    { latitude: userAddrCoords.latitude!, longitude: userAddrCoords.longitude! },
                    { latitude: destLat, longitude: destLng }
                ) / 1000;

            // If store address is cross-state (> 100 km) and user address is much closer, use user address
            if (storeDist > 100 && userDist < storeDist) {
                chosenAddr = defaultUserAddr;
                chosenCoords = userAddrCoords;
                source = defaultUserAddr.isDefault ? "user_default_address" : "user_saved_address";
            } else {
                chosenAddr = storeAddress;
                chosenCoords = storeCoords;
                source = (vendorProfile as any)?.pickupAddress ? "vendor_pickup_address" : "vendor_store";
            }
        } else if (hasStoreCoords) {
            chosenAddr = storeAddress;
            chosenCoords = storeCoords;
            source = (vendorProfile as any)?.pickupAddress ? "vendor_pickup_address" : "vendor_store";
        } else if (hasUserCoords) {
            chosenAddr = defaultUserAddr;
            chosenCoords = userAddrCoords;
            source = defaultUserAddr.isDefault ? "user_default_address" : "user_saved_address";
        } else if (storeAddress) {
            chosenAddr = storeAddress;
            chosenCoords = storeCoords;
            source = "vendor_store";
        } else {
            chosenAddr = defaultUserAddr;
            chosenCoords = userAddrCoords;
            source = "user_default_address";
        }

        const isComplete = Boolean(
            chosenAddr.addressLine1 &&
            chosenAddr.city &&
            chosenAddr.state &&
            chosenAddr.postalCode
        );

        const storeName = vendorProfile?.storeName || (user ? `${user.firstName || ""} ${user.lastName || ""}`.trim() : "Store");
        const contactName = chosenAddr.fullName || (user ? `${user.firstName || ""} ${user.lastName || ""}`.trim() : undefined);
        const contactPhone = chosenAddr.mobileNumber || user?.mobileNumber || undefined;

        const formattedAddress = chosenAddr.formattedAddress || [
            chosenAddr.addressLine1,
            chosenAddr.addressLine2,
            chosenAddr.city,
            chosenAddr.state,
            chosenAddr.postalCode,
        ].filter(Boolean).join(", ");

        return {
            vendorId: vendorProfile?.user || user?._id || targetId,
            vendorProfileId: vendorProfile?._id,
            storeName,
            contactName,
            contactPhone,
            addressLine1: chosenAddr.addressLine1 || "",
            addressLine2: chosenAddr.addressLine2 || "",
            area: chosenAddr.area || "",
            city: chosenAddr.city || "",
            state: chosenAddr.state || "",
            postalCode: chosenAddr.postalCode || "",
            country: chosenAddr.country || "India",
            landmark: chosenAddr.landmark || "",
            latitude: chosenCoords.latitude,
            longitude: chosenCoords.longitude,
            formattedAddress,
            isComplete,
            hasCoordinates: chosenCoords.latitude !== null && chosenCoords.longitude !== null,
            source,
            warnings:
                chosenCoords.latitude === null || chosenCoords.longitude === null
                    ? [
                        "Pickup latitude and longitude are not set. Distance calculation will require manual coordinates or geocoding.",
                    ]
                    : [],
        };
    }

    /**
     * Previews distance calculation for given or vendor pickup coordinates and destination coordinates.
     */
    async calculateDistancePreview(
        userId: string,
        payload: {
            pickup?: { latitude?: number | string; longitude?: number | string };
            dropoff?:
                | string
                | {
                      latitude?: number | string;
                      longitude?: number | string;
                      mapLink?: string;
                  };
            mapLink?: string;
            mapUrl?: string;
            dropoffAddress?: {
                latitude?: number | string;
                longitude?: number | string;
                mapLink?: string;
            };
        }
    ) {
        // 1. Find dropoff map link from any possible field
        let mapLink =
            (typeof payload.dropoff === "string" ? payload.dropoff : undefined) ||
            (typeof payload.dropoff === "object" && payload.dropoff !== null
                ? (payload.dropoff as any).mapLink || (payload.dropoff as any).mapUrl
                : undefined) ||
            payload.mapLink ||
            payload.mapUrl ||
            payload.dropoffAddress?.mapLink ||
            (payload.dropoffAddress as any)?.mapUrl;

        // If map link not found yet, check if addressLine1 or formattedAddress is a map URL
        if (!mapLink && typeof payload.dropoff === "object" && payload.dropoff !== null) {
            const addr1 = (payload.dropoff as any).addressLine1;
            const formatted = (payload.dropoff as any).formattedAddress;
            if (
                typeof addr1 === "string" &&
                /(?:goo\.gl|maps\.app\.goo\.gl|google\.com\/maps)/i.test(addr1)
            ) {
                mapLink = addr1.trim();
            } else if (
                typeof formatted === "string" &&
                /(?:goo\.gl|maps\.app\.goo\.gl|google\.com\/maps)/i.test(formatted)
            ) {
                mapLink = formatted.trim();
            }
        }

        // Check if mapLink is a Google Directions link (containing both origin and destination)
        let linkOrigin: { latitude: number; longitude: number } | undefined;
        let linkDest: { latitude: number; longitude: number } | undefined;
        if (typeof mapLink === "string" && mapLink.trim()) {
            const dirs = await this.mapLinkService.parseDirectionsFromLink(
                mapLink.trim()
            );
            if (dirs?.origin && dirs?.destination) {
                linkOrigin = dirs.origin;
                linkDest = dirs.destination;
            }
        }

        // If map link is provided, parse it and give it #1 priority over frontend coordinates
        let mapLinkCoords:
            | { latitude: number; longitude: number }
            | null
            | undefined = linkDest;
        if (!mapLinkCoords && typeof mapLink === "string" && mapLink.trim()) {
            const parsed = await this.mapLinkService.parseMapLinkToCoordinates(
                mapLink.trim()
            );
            if (parsed) {
                mapLinkCoords = parsed;
            }
        }

        // Find dropoff coordinates from dropoff or dropoffAddress as secondary fallback
        let dropoffLat: number | undefined;
        let dropoffLng: number | undefined;

        if (typeof payload.dropoff === "object" && payload.dropoff !== null) {
            const rawLat = (payload.dropoff as any).latitude;
            const rawLng = (payload.dropoff as any).longitude;
            if (rawLat !== undefined && rawLat !== null && rawLat !== "") {
                const parsed = Number(rawLat);
                if (!Number.isNaN(parsed)) dropoffLat = parsed;
            }
            if (rawLng !== undefined && rawLng !== null && rawLng !== "") {
                const parsed = Number(rawLng);
                if (!Number.isNaN(parsed)) dropoffLng = parsed;
            }
        } else if (payload.dropoffAddress) {
            const rawLat = payload.dropoffAddress.latitude;
            const rawLng = payload.dropoffAddress.longitude;
            if (rawLat !== undefined && rawLat !== null && rawLat !== "") {
                const parsed = Number(rawLat);
                if (!Number.isNaN(parsed)) dropoffLat = parsed;
            }
            if (rawLng !== undefined && rawLng !== null && rawLng !== "") {
                const parsed = Number(rawLng);
                if (!Number.isNaN(parsed)) dropoffLng = parsed;
            }
        }

        const dropoffCoords: {
            latitude?: number | undefined;
            longitude?: number | undefined;
        } = {
            latitude: mapLinkCoords?.latitude ?? dropoffLat,
            longitude: mapLinkCoords?.longitude ?? dropoffLng,
        };

        // 2. Resolve pickup coordinates
        let pickupCoords:
            | { latitude?: number | undefined; longitude?: number | undefined }
            | undefined = undefined;

        // A) If directions link provides origin and no custom pickup was passed, use link origin
        if (linkOrigin && !payload.pickup) {
            pickupCoords = linkOrigin;
        }

        // B) Check if pickup is provided via map link
        if (!pickupCoords) {
            const pickupMapLink =
                (typeof payload.pickup === "string" ? payload.pickup : undefined) ||
                (typeof payload.pickup === "object" && payload.pickup !== null
                    ? (payload.pickup as any).mapLink
                    : undefined);

            if (typeof pickupMapLink === "string" && pickupMapLink.trim()) {
                const parsedPickup =
                    await this.mapLinkService.parseMapLinkToCoordinates(
                        pickupMapLink.trim()
                    );
                if (parsedPickup) {
                    pickupCoords = parsedPickup;
                }
            }
        }

        // C) Check if pickup coordinates are passed
        if (
            !pickupCoords &&
            typeof payload.pickup === "object" &&
            payload.pickup !== null
        ) {
            const lat = Number((payload.pickup as any).latitude);
            const lng = Number((payload.pickup as any).longitude);
            if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
                pickupCoords = { latitude: lat, longitude: lng };
            }
        }

        // D) Auto-resolve pickup from vendor profile model or addresses model (pickup == vendor address)
        const storeInfo = await this.getDefaultPickupAddress(
            userId,
            undefined,
            dropoffCoords
        ).catch(() => null);

        if (
            !pickupCoords ||
            !this.distanceService.isValidCoordinate(
                pickupCoords.latitude,
                pickupCoords.longitude
            )
        ) {
            if (storeInfo?.hasCoordinates && storeInfo.latitude && storeInfo.longitude) {
                pickupCoords = {
                    latitude: storeInfo.latitude,
                    longitude: storeInfo.longitude,
                };
            }
        }

        const distance = await this.distanceService.calculateDistance(
            pickupCoords,
            dropoffCoords
        );

        const pricing = calculateManualDeliveryPricing(distance.valueKm);

        const pickupSource = linkOrigin
            ? "directions_link"
            : payload.pickup
            ? "custom_pickup"
            : storeInfo?.source || "vendor_store";

        const warnings: string[] = [];
        if (typeof distance.valueKm === "number" && distance.valueKm > 100) {
            warnings.push(
                `High distance detected (${distance.valueKm} km). Pickup location used: ${
                    storeInfo?.city ? `${storeInfo.city}, ${storeInfo.state}` : "vendor store"
                } (Lat: ${pickupCoords?.latitude}, Lng: ${pickupCoords?.longitude}). If your store is in Chennai, please update your store address in your vendor profile.`
            );
        }

        const isDeliverable =
            typeof distance.valueKm === "number"
                ? distance.valueKm <= MANUAL_DELIVERY_MAX_DISTANCE_KM
                : true;

        if (
            typeof distance.valueKm === "number" &&
            distance.valueKm > MANUAL_DELIVERY_MAX_DISTANCE_KM
        ) {
            warnings.push(MANUAL_DELIVERY_DISTANCE_EXCEEDED_MESSAGE);
        }

        return {
            ...distance,
            isDeliverable,
            maxDistanceKm: MANUAL_DELIVERY_MAX_DISTANCE_KM,
            pickup: {
                source: pickupSource,
                storeName: storeInfo?.storeName,
                city: storeInfo?.city,
                state: storeInfo?.state,
                coordinates: this.distanceService.isValidCoordinate(
                    pickupCoords?.latitude,
                    pickupCoords?.longitude
                )
                    ? pickupCoords
                    : undefined,
            },
            pickupCoordinates:
                this.distanceService.isValidCoordinate(
                    pickupCoords?.latitude,
                    pickupCoords?.longitude
                )
                    ? pickupCoords
                    : undefined,
            dropoffCoordinates:
                this.distanceService.isValidCoordinate(
                    dropoffCoords.latitude,
                    dropoffCoords.longitude
                )
                    ? (dropoffCoords as { latitude: number; longitude: number })
                    : undefined,
            warnings: warnings.length > 0 ? warnings : undefined,
            pricing,
        };
    }

    /**
     * Creates a new manual delivery request.
     */
    async createManualDelivery(
        userId: string,
        payload: {
            customer: {
                name: string;
                mobileNumber: string;
                countryCode?: string;
                customerId?: string | null;
            };
            dropoff: {
                addressLine1: string;
                addressLine2?: string;
                area?: string;
                city?: string;
                state?: string;
                postalCode?: string;
                country?: string;
                landmark?: string;
                latitude?: number | null;
                longitude?: number | null;
                formattedAddress?: string;
                mapLink?: string | null;
            };
            customerNotes?: string;
            vendorId?: string;
        }
    ) {
        const user = await this.repo.findUserById(userId);
        if (!user) {
            throw new AppError("User not found", 404);
        }

        const isAdmin = this.isUserAdmin(user);

        // Determine target vendor (admin can act on behalf of specific vendorId)
        let targetVendorUserId = userId;
        if (isAdmin && payload.vendorId) {
            targetVendorUserId = payload.vendorId;
        }

        // Fetch vendor profile
        const vendorProfile = await this.repo.findVendorProfileByUserId(
            targetVendorUserId
        );
        if (!vendorProfile) {
            throw new AppError(
                "Registered vendor profile not found. A valid vendor profile with store address is required.",
                400
            );
        }

        // Snapshot pickup address (resolving from vendor profile model or addresses model)
        const pickupInfo = await this.getDefaultPickupAddress(
            userId,
            targetVendorUserId
        );

        if (!pickupInfo.isComplete) {
            throw new AppError(
                "Vendor store address is incomplete. Please ensure address line, city, state, and postal code are set in the vendor profile or saved addresses.",
                400
            );
        }

        const pickupSnapshot: any = {
            vendorId: new Types.ObjectId(targetVendorUserId),
            vendorProfileId: vendorProfile._id,
            storeName: pickupInfo.storeName || vendorProfile.storeName,
            contactName: `${user.firstName || ""} ${user.lastName || ""}`.trim() || undefined,
            contactPhone: user.mobileNumber || undefined,
            addressLine1: pickupInfo.addressLine1,
            addressLine2: pickupInfo.addressLine2 || "",
            area: pickupInfo.area || "",
            city: pickupInfo.city,
            state: pickupInfo.state,
            postalCode: pickupInfo.postalCode,
            country: pickupInfo.country || "India",
            landmark: pickupInfo.landmark || "",
            latitude: pickupInfo.latitude,
            longitude: pickupInfo.longitude,
            formattedAddress: pickupInfo.formattedAddress,
        };

        if (
            pickupInfo.latitude !== null &&
            pickupInfo.longitude !== null
        ) {
            pickupSnapshot.location = {
                type: "Point",
                coordinates: [pickupInfo.longitude, pickupInfo.latitude],
            };
        }

        // Parse map link if provided to resolve dropoff coordinates
        let mapLink =
            payload.dropoff.mapLink?.trim() ||
            (payload.dropoff as any).mapUrl?.trim() ||
            null;
        if (!mapLink) {
            const addr1 = payload.dropoff.addressLine1;
            const formatted = payload.dropoff.formattedAddress;
            if (
                typeof addr1 === "string" &&
                /(?:goo\.gl|maps\.app\.goo\.gl|google\.com\/maps)/i.test(addr1)
            ) {
                mapLink = addr1.trim();
            } else if (
                typeof formatted === "string" &&
                /(?:goo\.gl|maps\.app\.goo\.gl|google\.com\/maps)/i.test(formatted)
            ) {
                mapLink = formatted.trim();
            }
        }
        let mapLinkCoords: { latitude: number; longitude: number } | null = null;
        if (mapLink) {
            try {
                mapLinkCoords =
                    await this.mapLinkService.parseMapLinkToCoordinates(mapLink);
            } catch {
                // Silently fallback if network issue or unparseable
            }
        }

        const rawDropoffCoords = this.extractCoordinates(payload.dropoff);
        const dropoffCoords = {
            latitude: mapLinkCoords?.latitude ?? rawDropoffCoords.latitude,
            longitude: mapLinkCoords?.longitude ?? rawDropoffCoords.longitude,
        };

        const formattedDropoff =
            payload.dropoff.formattedAddress ||
            [
                payload.dropoff.addressLine1,
                payload.dropoff.addressLine2,
                payload.dropoff.area,
                payload.dropoff.city,
                payload.dropoff.state,
                payload.dropoff.postalCode,
            ]
                .filter(Boolean)
                .join(", ");

        const dropoffSnapshot: any = {
            addressLine1: payload.dropoff.addressLine1.trim(),
            addressLine2: payload.dropoff.addressLine2?.trim() || "",
            area: payload.dropoff.area?.trim() || "",
            city: payload.dropoff.city?.trim() || pickupInfo.city,
            state: payload.dropoff.state?.trim() || pickupInfo.state,
            postalCode: payload.dropoff.postalCode?.trim() || "",
            country: payload.dropoff.country?.trim() || "India",
            landmark: payload.dropoff.landmark?.trim() || "",
            latitude: dropoffCoords.latitude,
            longitude: dropoffCoords.longitude,
            formattedAddress: formattedDropoff,
            mapLink: mapLink,
        };

        if (
            dropoffCoords.latitude !== null &&
            dropoffCoords.longitude !== null &&
            this.distanceService.isValidCoordinate(
                dropoffCoords.latitude,
                dropoffCoords.longitude
            )
        ) {
            dropoffSnapshot.location = {
                type: "Point",
                coordinates: [dropoffCoords.longitude, dropoffCoords.latitude],
            };
        }

        // Pickup coordinates from resolved pickupInfo
        const pickupCoords = {
            latitude: pickupInfo.latitude ?? undefined,
            longitude: pickupInfo.longitude ?? undefined,
        };

        // Calculate distance
        const distance = await this.distanceService.calculateDistance(
            pickupCoords,
            dropoffCoords
        );

        // Validate maximum allowed delivery distance (7 km)
        if (
            typeof distance.valueKm === "number" &&
            distance.valueKm > MANUAL_DELIVERY_MAX_DISTANCE_KM
        ) {
            throw new AppError(
                MANUAL_DELIVERY_DISTANCE_EXCEEDED_MESSAGE,
                400
            );
        }

        // Calculate distance-based pricing (delivery fee + platform fee ₹3 + 18% GST)
        const pricing = calculateManualDeliveryPricing(distance.valueKm);

        // Generate unique delivery reference number
        const deliveryNumber = await this.repo.generateDeliveryNumber();

        // Status history entry
        const statusHistoryEntry = {
            status: MANUAL_DELIVERY_STATUS.CREATED,
            title: STATUS_DISPLAY_TITLES.CREATED,
            remark: "Manual delivery request created from phone call order.",
            updatedBy: new Types.ObjectId(userId),
            updatedByRole: isAdmin ? "admin" : "vendor",
            updatedAt: new Date(),
        };

        // Create document
        const createPayload: Partial<IManualDelivery> = {
            deliveryNumber,
            vendor: new Types.ObjectId(targetVendorUserId),
            vendorProfile: vendorProfile._id as Types.ObjectId,
            createdBy: new Types.ObjectId(userId),
            source: MANUAL_DELIVERY_SOURCE.PHONE_CALL,
            status: MANUAL_DELIVERY_STATUS.CREATED,
            pickup: pickupSnapshot,
            customer: {
                name: payload.customer.name.trim(),
                mobileNumber: payload.customer.mobileNumber.trim(),
                countryCode: payload.customer.countryCode?.trim() || "+91",
                customerId: payload.customer.customerId
                    ? new Types.ObjectId(payload.customer.customerId)
                    : null,
            },
            dropoff: dropoffSnapshot,
            distance,
            pricing,
            paymentStatus: MANUAL_DELIVERY_PAYMENT_STATUS.PENDING,
            paymentMethod: null,
            paymentTransaction: null,
            paidAt: null,
            statusHistory: [statusHistoryEntry as any],
            assignmentHistory: [],
            isActive: true,
        };

        if (payload.customerNotes?.trim()) {
            createPayload.customerNotes = payload.customerNotes.trim();
        }

        const manualDelivery = await this.repo.create(createPayload);

        await this.whatsappService.sendCreated(manualDelivery);

        // Notify all active drivers that a new manual delivery order is available to take
        this.notificationService.notifyDriversNewAvailableDelivery(manualDelivery);

        return manualDelivery;
    }

    /**
     * Retrieves delivery details by ID with access control.
     */
    async getDeliveryById(deliveryId: string, userId: string) {
        const user = await this.repo.findUserById(userId);
        if (!user) throw new AppError("User not found", 404);

        const delivery = await this.repo.findById(deliveryId);
        if (!delivery || !delivery.isActive) {
            throw new AppError("Manual delivery not found", 404);
        }

        const isAdmin = this.isUserAdmin(user);
        const isVendorOwner =
            delivery.vendor?.toString() === userId.toString() ||
            (delivery.vendor as any)?._id?.toString() === userId.toString();

        const isAssignedDriver =
            delivery.driverUser?.toString() === userId.toString() ||
            (delivery.driverUser as any)?._id?.toString() === userId.toString() ||
            delivery.driver?.toString() === userId.toString() ||
            (delivery.driver as any)?._id?.toString() === userId.toString();

        if (!isAdmin && !isVendorOwner && !isAssignedDriver) {
            throw new AppError(
                "You are not authorized to view this manual delivery",
                403
            );
        }

        return delivery;
    }

    /**
     * Lists accessible deliveries with filtering and pagination.
     */
    async listDeliveries(
        userId: string,
        params: {
            page?: number;
            limit?: number;
            status?: string;
            search?: string;
            customerMobile?: string;
            startDate?: string;
            endDate?: string;
            deliveryNumber?: string;
            vendorId?: string;
            sortBy?: string;
            sortOrder?: "asc" | "desc";
        }
    ) {
        const user = await this.repo.findUserById(userId);
        if (!user) throw new AppError("User not found", 404);

        const isAdmin = this.isUserAdmin(user);
        const filter: IManualDeliveryFilter = {};

        if (!isAdmin) {
            // Vendors can only view their own deliveries
            filter.vendor = userId;
        } else if (params.vendorId) {
            // Admin can optionally filter by vendor
            filter.vendor = params.vendorId;
        }

        if (params.status && params.status in MANUAL_DELIVERY_STATUS) {
            filter.status = params.status as ManualDeliveryStatus;
        }

        if (params.search) filter.search = params.search;
        if (params.customerMobile) filter.customerMobile = params.customerMobile;
        if (params.deliveryNumber) filter.deliveryNumber = params.deliveryNumber;

        if (params.startDate) {
            const parsed = new Date(params.startDate);
            if (!Number.isNaN(parsed.getTime())) filter.startDate = parsed;
        }

        if (params.endDate) {
            const parsed = new Date(params.endDate);
            if (!Number.isNaN(parsed.getTime())) filter.endDate = parsed;
        }

        const pagination: IPaginationOptions = {
            page: Number(params.page) || 1,
            limit: Number(params.limit) || 10,
            sortBy: params.sortBy || "createdAt",
            sortOrder: params.sortOrder === "asc" ? "asc" : "desc",
        };

        return this.repo.findWithPagination(filter, pagination);
    }

    /**
     * Updates eligible fields on a manual delivery request (e.g. dropoff address, notes).
     */
    async updateDelivery(
        deliveryId: string,
        userId: string,
        updateData: {
            customer?: {
                name?: string;
                mobileNumber?: string;
                countryCode?: string;
            };
            dropoff?: {
                addressLine1?: string;
                addressLine2?: string;
                area?: string;
                city?: string;
                state?: string;
                postalCode?: string;
                country?: string;
                landmark?: string;
                latitude?: number | null;
                longitude?: number | null;
                formattedAddress?: string;
                mapLink?: string | null;
            };
            customerNotes?: string;
        }
    ) {
        const delivery = await this.getDeliveryById(deliveryId, userId);

        if (!EDITABLE_STATUSES.includes(delivery.status)) {
            throw new AppError(
                `Delivery cannot be modified in its current status (${delivery.status}). Modifications are only allowed when CREATED.`,
                400
            );
        }

        const setDoc: Record<string, any> = {};

        if (updateData.customer) {
            if (updateData.customer.name) {
                setDoc["customer.name"] = updateData.customer.name.trim();
            }
            if (updateData.customer.mobileNumber) {
                setDoc["customer.mobileNumber"] = updateData.customer.mobileNumber.trim();
            }
            if (updateData.customer.countryCode) {
                setDoc["customer.countryCode"] = updateData.customer.countryCode.trim();
            }
        }

        if (updateData.customerNotes !== undefined) {
            setDoc["customerNotes"] = updateData.customerNotes.trim();
        }

        if (updateData.dropoff) {
            let mapLinkCoords: { latitude: number; longitude: number } | null = null;
            if (updateData.dropoff.mapLink?.trim()) {
                try {
                    mapLinkCoords =
                        await this.mapLinkService.parseMapLinkToCoordinates(
                            updateData.dropoff.mapLink.trim()
                        );
                    if (mapLinkCoords) {
                        updateData.dropoff.latitude = mapLinkCoords.latitude;
                        updateData.dropoff.longitude = mapLinkCoords.longitude;
                    }
                } catch {
                    // Fall back gracefully
                }
            }

            for (const [key, val] of Object.entries(updateData.dropoff)) {
                if (val !== undefined) {
                    setDoc[`dropoff.${key}`] =
                        typeof val === "string" ? val.trim() : val;
                }
            }

            // Recalculate distance if coordinates changed
            const mergedDropoff = {
                ...delivery.dropoff,
                ...updateData.dropoff,
            };
            const dropoffCoords = this.extractCoordinates(mergedDropoff);
            const pickupCoords = this.extractCoordinates(delivery.pickup);

            if (dropoffCoords.latitude !== null && dropoffCoords.longitude !== null) {
                setDoc["dropoff.location"] = {
                    type: "Point",
                    coordinates: [dropoffCoords.longitude, dropoffCoords.latitude],
                };
            }

            const newDistance = await this.distanceService.calculateDistance(
                pickupCoords,
                dropoffCoords
            );

            // Validate maximum allowed delivery distance (7 km)
            if (
                typeof newDistance.valueKm === "number" &&
                newDistance.valueKm > MANUAL_DELIVERY_MAX_DISTANCE_KM
            ) {
                throw new AppError(
                    MANUAL_DELIVERY_DISTANCE_EXCEEDED_MESSAGE,
                    400
                );
            }

            setDoc["distance"] = newDistance;
            if (delivery.paymentStatus !== MANUAL_DELIVERY_PAYMENT_STATUS.PAID) {
                setDoc["pricing"] = calculateManualDeliveryPricing(newDistance.valueKm);
            }
        }

        const updated = await this.repo.updateById(deliveryId, {
            $set: setDoc,
        });

        return updated;
    }

    /**
     * Assigns a driver to a manual delivery request.
     */
    async assignDriver(
        deliveryId: string,
        userId: string,
        driverId: string
    ) {
        const user = await this.repo.findUserById(userId);
        if (!user) throw new AppError("User not found", 404);

        const delivery = await this.getDeliveryById(deliveryId, userId);

        if (delivery.status !== MANUAL_DELIVERY_STATUS.CREATED) {
            throw new AppError(
                `Driver cannot be assigned. Delivery status is '${delivery.status}' (expected 'CREATED').`,
                400
            );
        }

        // Validate driver existence and eligibility
        const driverProfile = await this.repo.findDriverProfile(driverId);
        let driverProfileId: Types.ObjectId;
        let driverUserId: Types.ObjectId;
        let driverUser: any;
        let driverName: string;
        let driverPhone: string;
        let vehicleType = "bike";
        let vehicleNumber = "";
        let driverModel: "DriverProfile" | "User" = "DriverProfile";

        if (driverProfile) {
            if (
                driverProfile.profileStatus === "suspended" ||
                driverProfile.profileStatus === "rejected"
            ) {
                throw new AppError(
                    `Driver profile is currently ${driverProfile.profileStatus} and cannot be assigned`,
                    400
                );
            }

            driverProfileId = driverProfile._id as Types.ObjectId;
            driverUser = driverProfile.user as any;
            driverUserId = driverUser?._id ? (driverUser._id as Types.ObjectId) : (driverProfile.user as Types.ObjectId);
            driverName = `${driverUser?.firstName || ""} ${driverUser?.lastName || ""}`.trim() || "Driver";
            driverPhone = driverUser?.mobileNumber || "";
            vehicleType = driverProfile.vehicleType || "bike";
            vehicleNumber = driverProfile.vehicleNumber || "";
            driverModel = "DriverProfile";
        } else {
            // Driver profile not found - fall back to User record by userId
            const userDoc = await this.repo.findUserById(driverId);
            if (!userDoc) {
                throw new AppError("Driver not found", 404);
            }

            driverProfileId = new Types.ObjectId(userDoc._id.toString());
            driverUser = userDoc;
            driverUserId = new Types.ObjectId(userDoc._id.toString());
            driverName = `${userDoc.firstName || ""} ${userDoc.lastName || ""}`.trim() || "Driver";
            driverPhone = userDoc.mobileNumber || "";
            vehicleType = "bike";
            vehicleNumber = "";
            driverModel = "User";
        }

        const driverSnapshot = {
            driverId: driverProfileId,
            name: driverName,
            phone: driverPhone,
            vehicleType,
            vehicleNumber,
        };

        const statusHistoryEntry = {
            status: MANUAL_DELIVERY_STATUS.ASSIGNED,
            title: STATUS_DISPLAY_TITLES.ASSIGNED,
            remark: vehicleNumber
                ? `Assigned to driver ${driverName} (${vehicleNumber}).`
                : `Assigned to driver ${driverName}.`,
            updatedBy: new Types.ObjectId(userId),
            updatedByRole: this.isUserAdmin(user) ? "admin" : "vendor",
            updatedAt: new Date(),
        };

        const assignmentHistoryEntry = {
            driver: driverProfileId,
            driverName,
            action: "ASSIGNED",
            assignedAt: new Date(),
        };

        const assigned = await this.repo.assignDriverAtomic(
            deliveryId,
            driverProfileId,
            driverUserId,
            driverSnapshot,
            statusHistoryEntry,
            assignmentHistoryEntry,
            driverModel
        );

        if (!assigned) {
            throw new AppError(
                "Failed to assign driver. The delivery may have been modified concurrently.",
                409
            );
        }

        // Notify assigned driver with push notification
        this.notificationService.notifyAssignedDriver(
            assigned,
            driverUserId
        );

        return assigned;
    }

    /**
     * Cancels a manual delivery request.
     */
    async cancelDelivery(
        deliveryId: string,
        userId: string,
        reason?: string
    ) {
        const user = await this.repo.findUserById(userId);
        if (!user) throw new AppError("User not found", 404);

        const delivery = await this.getDeliveryById(deliveryId, userId);

        if (TERMINAL_STATUSES.includes(delivery.status)) {
            throw new AppError(
                `Delivery cannot be cancelled because it is already ${delivery.status}.`,
                400
            );
        }

        // Strict Rider Acceptance Cancellation Guard
        const acceptedStatuses: ManualDeliveryStatus[] = [
            MANUAL_DELIVERY_STATUS.ACCEPTED,
            MANUAL_DELIVERY_STATUS.PICKED_UP,
            MANUAL_DELIVERY_STATUS.OUT_FOR_DELIVERY,
            MANUAL_DELIVERY_STATUS.REACHED,
        ];
        const isRiderAccepted =
            Boolean(delivery.acceptedAt) ||
            Boolean(delivery.driver && delivery.acceptedAt) ||
            acceptedStatuses.includes(delivery.status);

        if (isRiderAccepted) {
            throw new BadRequestException(
                "Once accepted by the rider, cancellation is not allowed."
            );
        }

        const isAdmin = this.isUserAdmin(user);
        const vendorOrAdminFilter = isAdmin
            ? {}
            : { vendor: new Types.ObjectId(userId) };

        const statusHistoryEntry = {
            status: MANUAL_DELIVERY_STATUS.CANCELLED,
            title: STATUS_DISPLAY_TITLES.CANCELLED,
            remark: reason || "Delivery was cancelled.",
            updatedBy: new Types.ObjectId(userId),
            updatedByRole: isAdmin ? "admin" : "vendor",
            updatedAt: new Date(),
        };

        const cancelled = await this.repo.cancelDeliveryAtomic(
            deliveryId,
            vendorOrAdminFilter,
            reason || "Cancelled by vendor",
            statusHistoryEntry
        );

        if (!cancelled) {
            throw new AppError(
                "Unable to cancel delivery. It may already be completed or cancelled.",
                400
            );
        }

        return cancelled;
    }

    // ==========================================
    // DRIVER OPERATIONS
    // ==========================================

    /**
     * Resolves the DriverProfile for the authenticated user.
     * If driver profile is not found, falls back to using the authenticated user record and ID.
     */
    async getDriverProfileForUser(userId: string) {
        const driverProfile = await this.repo.findDriverProfile(userId);
        if (!driverProfile) {
            const user = await this.repo.findUserById(userId);
            if (!user) {
                throw new AppError(
                    "Driver profile not found and user account not found",
                    404
                );
            }
            return {
                _id: new Types.ObjectId(user._id.toString()),
                user: user,
                profileStatus: "approved",
                vehicleType: "bike",
                vehicleNumber: "",
                isOnline: true,
                isFallbackUser: true,
            };
        }
        return driverProfile;
    }

    /**
     * Lists manual deliveries assigned to the authenticated driver.
     */
    async listDriverDeliveries(
        userId: string,
        params: {
            page?: number;
            limit?: number;
            status?: string;
        }
    ) {
        const driverProfile = await this.getDriverProfileForUser(userId);

        const filter: IManualDeliveryFilter = {
            driver: driverProfile._id.toString(),
            driverUser: userId,
        };

        if (params.status && params.status in MANUAL_DELIVERY_STATUS) {
            filter.status = params.status as ManualDeliveryStatus;
        }

        const pagination: IPaginationOptions = {
            page: Number(params.page) || 1,
            limit: Number(params.limit) || 10,
            sortBy: "assignedAt",
            sortOrder: "desc",
        };

        return this.repo.findWithPagination(filter, pagination);
    }

    /**
     * Retrieves an assigned or available manual delivery for the authenticated driver.
     */
    async getDriverDeliveryById(deliveryId: string, userId: string) {
        const driverProfile = await this.getDriverProfileForUser(userId);
        const delivery = await this.repo.findById(deliveryId);

        if (!delivery || !delivery.isActive) {
            throw new AppError("Manual delivery not found", 404);
        }

        // Available deliveries (CREATED with no assigned driver) are accessible for viewing
        // so drivers can inspect order details before taking it.
        const isAvailableOrder =
            delivery.status === MANUAL_DELIVERY_STATUS.CREATED && !delivery.driver;

        const driverProfileIdStr = driverProfile._id.toString();
        const userIdStr = userId.toString();
        const deliveryDriverId =
            (delivery.driver as any)?._id?.toString() ||
            delivery.driver?.toString();
        const deliveryDriverUserId =
            (delivery.driverUser as any)?._id?.toString() ||
            delivery.driverUser?.toString() ||
            delivery.driverSnapshot?.driverId?.toString();

        const isDriver =
            deliveryDriverId === driverProfileIdStr ||
            deliveryDriverId === userIdStr ||
            deliveryDriverUserId === userIdStr ||
            deliveryDriverUserId === driverProfileIdStr;

        if (!isAvailableOrder && !isDriver) {
            throw new AppError(
                "You are not authorized to view this manual delivery",
                403
            );
        }

        return delivery;
    }

    /**
     * Driver accepts an assigned manual delivery.
     */
    async driverAccept(deliveryId: string, userId: string) {
        const driverProfile = await this.getDriverProfileForUser(userId);
        const delivery = await this.getDriverDeliveryById(deliveryId, userId);

        if (delivery.status !== MANUAL_DELIVERY_STATUS.ASSIGNED) {
            throw new AppError(
                `Cannot accept delivery. Current status is '${delivery.status}' (expected 'ASSIGNED').`,
                400
            );
        }

        const statusHistoryEntry = {
            status: MANUAL_DELIVERY_STATUS.ACCEPTED,
            title: STATUS_DISPLAY_TITLES.ACCEPTED,
            remark: "Driver accepted the delivery assignment.",
            updatedBy: new Types.ObjectId(userId),
            updatedByRole: "driver",
            updatedAt: new Date(),
        };

        const accepted = await this.repo.driverAcceptAtomic(
            deliveryId,
            driverProfile._id as Types.ObjectId,
            statusHistoryEntry,
            new Types.ObjectId(userId)
        );

        if (!accepted) {
            throw new AppError(
                "Failed to accept delivery. It may have already been accepted or reassigned.",
                409
            );
        }

        return accepted;
    }

    /**
     * Driver rejects an assigned manual delivery.
     * Records rejection in audit history and resets status back to CREATED for reassignment!
     */
    async driverReject(
        deliveryId: string,
        userId: string,
        reason?: string
    ) {
        const driverProfile = await this.getDriverProfileForUser(userId);
        const delivery = await this.getDriverDeliveryById(deliveryId, userId);

        if (delivery.status !== MANUAL_DELIVERY_STATUS.ASSIGNED) {
            throw new AppError(
                `Cannot reject delivery. Current status is '${delivery.status}' (expected 'ASSIGNED').`,
                400
            );
        }

        const rejectionReason = reason || "Driver declined the assignment";
        const driverUser = driverProfile.user as any;
        const driverName = `${driverUser?.firstName || ""} ${driverUser?.lastName || ""}`.trim() || "Driver";

        const statusHistoryEntry = {
            status: MANUAL_DELIVERY_STATUS.CREATED,
            title: "Driver Assignment Declined",
            remark: `Driver ${driverName} rejected the assignment: ${rejectionReason}. Returned to pool for reassignment.`,
            updatedBy: new Types.ObjectId(userId),
            updatedByRole: "driver",
            updatedAt: new Date(),
        };

        const assignmentHistoryEntry = {
            driver: driverProfile._id,
            driverName,
            action: "REJECTED",
            assignedAt: delivery.assignedAt || new Date(),
            respondedAt: new Date(),
            reason: rejectionReason,
        };

        const rejected = await this.repo.driverRejectAtomic(
            deliveryId,
            driverProfile._id as Types.ObjectId,
            rejectionReason,
            statusHistoryEntry,
            assignmentHistoryEntry,
            new Types.ObjectId(userId)
        );

        if (!rejected) {
            throw new AppError(
                "Failed to reject delivery. It may have already been updated.",
                409
            );
        }

        // Broadcast notification to all drivers that delivery has returned to available pool
        this.notificationService.notifyDriversNewAvailableDelivery(rejected);

        return rejected;
    }

    /**
     * Driver updates milestone delivery status (PICKED_UP, OUT_FOR_DELIVERY, REACHED, DELIVERED, FAILED).
     */
    async driverUpdateStatus(
        deliveryId: string,
        userId: string,
        newStatus: ManualDeliveryStatus,
        remark?: string,
        failureReason?: string
    ) {
        const driverProfile = await this.getDriverProfileForUser(userId);
        const delivery = await this.getDriverDeliveryById(deliveryId, userId);

        const currentStatus = delivery.status;

        // Valid transition checks
        const allowedTransitions: Record<ManualDeliveryStatus, ManualDeliveryStatus[]> = {
            CREATED: [],
            ASSIGNED: [],
            ACCEPTED: [MANUAL_DELIVERY_STATUS.PICKED_UP, MANUAL_DELIVERY_STATUS.FAILED],
            PICKED_UP: [MANUAL_DELIVERY_STATUS.OUT_FOR_DELIVERY, MANUAL_DELIVERY_STATUS.FAILED],
            OUT_FOR_DELIVERY: [
                MANUAL_DELIVERY_STATUS.REACHED,
                MANUAL_DELIVERY_STATUS.DELIVERED,
                MANUAL_DELIVERY_STATUS.FAILED,
            ],
            REACHED: [MANUAL_DELIVERY_STATUS.DELIVERED, MANUAL_DELIVERY_STATUS.FAILED],
            DELIVERED: [],
            CANCELLED: [],
            FAILED: [],
        };

        const allowed = allowedTransitions[currentStatus] || [];
        if (!allowed.includes(newStatus)) {
            throw new AppError(
                `Invalid status transition from '${currentStatus}' to '${newStatus}'. Allowed: ${allowed.join(", ") || "None"}`,
                400
            );
        }

        // Map status to timestamp field
        const timestampMap: Record<string, string> = {
            PICKED_UP: "pickedUpAt",
            OUT_FOR_DELIVERY: "outForDeliveryAt",
            REACHED: "reachedAt",
            DELIVERED: "deliveredAt",
            FAILED: "failedAt",
        };

        const timestampField = timestampMap[newStatus] || "updatedAt";
        const extraUpdates: Record<string, any> = {};

        if (newStatus === MANUAL_DELIVERY_STATUS.FAILED && failureReason) {
            extraUpdates.failureReason = failureReason.trim();
        }

        const statusHistoryEntry = {
            status: newStatus,
            title: STATUS_DISPLAY_TITLES[newStatus] || newStatus,
            remark: remark || failureReason || `Driver marked delivery as ${newStatus}.`,
            updatedBy: new Types.ObjectId(userId),
            updatedByRole: "driver",
            updatedAt: new Date(),
        };

        const updated = await this.repo.driverUpdateStatusAtomic(
            deliveryId,
            driverProfile._id as Types.ObjectId,
            [currentStatus],
            newStatus,
            timestampField,
            extraUpdates,
            statusHistoryEntry,
            new Types.ObjectId(userId)
        );

        if (!updated) {
            throw new AppError(
                "Failed to update delivery status. It may have been modified concurrently.",
                409
            );
        }

        // Notify vendor about status update
        this.notificationService.notifyVendorStatusUpdate(
            updated,
            newStatus,
            remark || failureReason
        );

        return updated;
    }

    /**
     * Lists manual deliveries currently available in the pool for any driver to take.
     */
    async listAvailableDeliveries(
        userId: string,
        params: {
            page?: number;
            limit?: number;
            search?: string;
            city?: string;
            deliveryNumber?: string;
            startDate?: string;
            endDate?: string;
        } = {}
    ) {
        // Ensure caller is a registered, active driver profile or valid user
        const driverProfile = await this.getDriverProfileForUser(userId);

        if (
            driverProfile.profileStatus === "suspended" ||
            driverProfile.profileStatus === "rejected"
        ) {
            throw new AppError(
                `Driver profile is currently ${driverProfile.profileStatus} and cannot browse deliveries`,
                403
            );
        }

        const pagination: IPaginationOptions = {
            page: Number(params.page) || 1,
            limit: Number(params.limit) || 10,
            sortBy: "createdAt",
            sortOrder: "desc",
        };

        const filters: any = {
            search: params.search,
            city: params.city,
            deliveryNumber: params.deliveryNumber,
            startDate: params.startDate ? new Date(params.startDate) : undefined,
            endDate: params.endDate ? new Date(params.endDate) : undefined,
        };

        const result = await this.repo.findAvailableDeliveries(
            filters,
            pagination
        );

        return {
            deliveries: result.deliveries,
            total: result.total,
            page: pagination.page,
            limit: pagination.limit,
            totalPages: Math.max(1, Math.ceil(result.total / pagination.limit)),
        };
    }

    /**
     * Driver takes an available manual delivery directly from the pool.
     * Atomically transitions status from CREATED -> ACCEPTED and assigns the driver.
     * Mirrors vendor orders takeOrder flow.
     */
    async driverTake(deliveryId: string, userId: string) {
        const driverProfile = await this.getDriverProfileForUser(userId);

        if (
            driverProfile.profileStatus === "suspended" ||
            driverProfile.profileStatus === "rejected"
        ) {
            throw new AppError(
                `Your driver profile is currently ${driverProfile.profileStatus} and cannot take deliveries`,
                400
            );
        }

        const driverUser = driverProfile.user as any;
        const driverName =
            `${driverUser?.firstName || ""} ${driverUser?.lastName || ""}`.trim() ||
            "Driver";

        const driverSnapshot = {
            driverId: driverProfile._id,
            name: driverName,
            phone: driverUser?.mobileNumber || "",
            vehicleType: driverProfile.vehicleType || "bike",
            vehicleNumber: driverProfile.vehicleNumber || "",
        };

        const statusHistoryEntry = {
            status: MANUAL_DELIVERY_STATUS.ACCEPTED,
            title: STATUS_DISPLAY_TITLES.ACCEPTED,
            remark: driverSnapshot.vehicleNumber
                ? `Delivery taken and accepted by driver ${driverName} (${driverSnapshot.vehicleNumber}).`
                : `Delivery taken and accepted by driver ${driverName}.`,
            updatedBy: new Types.ObjectId(userId),
            updatedByRole: "driver",
            updatedAt: new Date(),
        };

        const assignmentHistoryEntry = {
            driver: driverProfile._id,
            driverName,
            action: "ACCEPTED",
            assignedAt: new Date(),
            respondedAt: new Date(),
        };

        const isFallback = Boolean((driverProfile as any).isFallbackUser);
        const driverModel: "DriverProfile" | "User" = isFallback ? "User" : "DriverProfile";
        const driverUserId = driverUser?._id
            ? (driverUser._id as Types.ObjectId)
            : (driverProfile.user ? (driverProfile.user as Types.ObjectId) : new Types.ObjectId(userId));

        const taken = await this.repo.driverTakeOrderAtomic(
            deliveryId,
            driverProfile._id as Types.ObjectId,
            driverUserId,
            driverSnapshot,
            statusHistoryEntry,
            assignmentHistoryEntry,
            driverModel
        );

        if (!taken) {
            throw new AppError(
                "This delivery order has already been taken by another driver or is no longer available.",
                409
            );
        }

        // Notify vendor that order has been taken and accepted by driver
        this.notificationService.notifyVendorStatusUpdate(
            taken,
            MANUAL_DELIVERY_STATUS.ACCEPTED,
            `Delivery accepted by driver ${driverName}.`
        );

        return taken;
    }

    /**
     * Lists past completed or terminal deliveries for the authenticated driver.
     */
    async listDriverHistory(
        userId: string,
        params: {
            page?: number;
            limit?: number;
            search?: string;
            status?: string;
            startDate?: string;
            endDate?: string;
        } = {}
    ) {
        const driverProfile = await this.getDriverProfileForUser(userId);

        const pagination: IPaginationOptions = {
            page: Number(params.page) || 1,
            limit: Number(params.limit) || 10,
            sortBy: "deliveredAt",
            sortOrder: "desc",
        };

        const filters: any = {
            search: params.search,
            status: params.status,
            startDate: params.startDate ? new Date(params.startDate) : undefined,
            endDate: params.endDate ? new Date(params.endDate) : undefined,
        };

        const result = await this.repo.findDriverHistory(
            driverProfile._id,
            filters,
            pagination,
            new Types.ObjectId(userId)
        );

        return {
            deliveries: result.deliveries,
            total: result.total,
            page: pagination.page,
            limit: pagination.limit,
            totalPages: Math.max(1, Math.ceil(result.total / pagination.limit)),
        };
    }

    /**
     * Retrieves aggregated performance stats for the authenticated driver.
     */
    async getDriverStats(userId: string) {
        const driverProfile = await this.getDriverProfileForUser(userId);
        return await this.repo.getDriverStats(driverProfile._id, new Types.ObjectId(userId));
    }

    /**
     * Retrieves pricing summary for an existing delivery.
     */
    async getDeliverySummary(deliveryId: string, userId: string) {
        const delivery = await this.getDeliveryById(deliveryId, userId);
        return {
            deliveryId: delivery._id,
            deliveryNumber: delivery.deliveryNumber,
            distance: delivery.distance,
            pricing: delivery.pricing,
            paymentStatus: delivery.paymentStatus,
            paymentTransaction: delivery.paymentTransaction,
            paidAt: delivery.paidAt,
        };
    }

    /**
     * Marks a manual delivery as paid upon successful transaction verification
     * and notifies drivers and customer.
     */
    async markDeliveryPaid(
        deliveryId: string,
        transactionId: string,
        paymentMethodId?: string
    ) {
        const updated = await this.repo.markPaid(
            deliveryId,
            transactionId,
            paymentMethodId
        );
        if (updated) {
            void this.notificationService.notifyDriversNewAvailableDelivery(updated);
            void this.whatsappService.sendCreated(updated);
        }
        return updated;
    }
}


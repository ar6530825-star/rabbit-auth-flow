import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export interface CategoryPopularity {
    activeListings: bigint;
    category: string;
}
export interface Cell {
    value: Value;
    name: string;
}
export interface ChallengeReceipt {
    email: string;
    phone?: string;
    channel: DeliveryChannel;
    nextResendAt: Timestamp;
}
export type CoordinateE6 = bigint;
export type Error_ = {
    __kind__: "FrontendOriginsNotConfigured";
    FrontendOriginsNotConfigured: null;
} | {
    __kind__: "MixedSsoSources";
    MixedSsoSources: {
        otherKeys: Array<string>;
        ssoKeys: Array<string>;
    };
} | {
    __kind__: "Stale";
    Stale: {
        ageNs: bigint;
    };
} | {
    __kind__: "MalformedCandid";
    MalformedCandid: null;
} | {
    __kind__: "AmbiguousAttribute";
    AmbiguousAttribute: {
        field: string;
        sources: Array<string>;
    };
} | {
    __kind__: "NoAttributes";
    NoAttributes: null;
} | {
    __kind__: "UnknownNonce";
    UnknownNonce: null;
} | {
    __kind__: "UntrustedSsoSource";
    UntrustedSsoSource: {
        domain: string;
    };
} | {
    __kind__: "MissingField";
    MissingField: string;
} | {
    __kind__: "FrontendOriginMismatch";
    FrontendOriginMismatch: {
        got: string;
        expected: Array<string>;
    };
};
export interface HunterState {
    routeIds: Array<VendorId>;
    recentIds: Array<VendorId>;
    favoriteIds: Array<VendorId>;
}
export interface Location {
    latitudeE6: CoordinateE6;
    longitudeE6: CoordinateE6;
}
export type OnboardingError = {
    __kind__: "invalidEmail";
    invalidEmail: null;
} | {
    __kind__: "noPendingCode";
    noPendingCode: null;
} | {
    __kind__: "tooManyAttempts";
    tooManyAttempts: null;
} | {
    __kind__: "expiredCode";
    expiredCode: null;
} | {
    __kind__: "invalidPhone";
    invalidPhone: null;
} | {
    __kind__: "incorrectCode";
    incorrectCode: null;
} | {
    __kind__: "anonymous";
    anonymous: null;
} | {
    __kind__: "sendFailed";
    sendFailed: string;
} | {
    __kind__: "invalidName";
    invalidName: null;
} | {
    __kind__: "resendTooSoon";
    resendTooSoon: Timestamp;
} | {
    __kind__: "emailInUse";
    emailInUse: null;
};
export type OnboardingStatus = {
    __kind__: "verified";
    verified: Profile;
} | {
    __kind__: "pending";
    pending: ChallengeReceipt;
} | {
    __kind__: "signedOut";
    signedOut: null;
} | {
    __kind__: "newUser";
    newUser: null;
};
export interface Profile {
    name: string;
    email: string;
    phone?: string;
    verifiedAt: Timestamp;
}
export type Result = {
    __kind__: "ok";
    ok: ChallengeReceipt;
} | {
    __kind__: "err";
    err: OnboardingError;
};
export type Result_1 = {
    __kind__: "ok";
    ok: Profile;
} | {
    __kind__: "err";
    err: OnboardingError;
};
export type Result_2 = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: Error_;
};
export interface Result__1 {
    hasMore: boolean;
    rows: Array<Array<Cell>>;
}
export type Timestamp = bigint;
export type Value = {
    __kind__: "int";
    int: bigint;
} | {
    __kind__: "nat";
    nat: bigint;
} | {
    __kind__: "float";
    float: number;
} | {
    __kind__: "bool";
    bool: boolean;
} | {
    __kind__: "null";
    null: null;
} | {
    __kind__: "text";
    text: string;
};
export interface Vendor {
    id: VendorId;
    active: boolean;
    name: string;
    description: string;
    isSample: boolean;
    category: string;
    location: Location;
}
export type VendorId = string;
export enum DeliveryChannel {
    sms = "sms",
    email = "email"
}
export enum UserRole {
    admin = "admin",
    user = "user",
    guest = "guest"
}
export interface backendInterface {
    addMyRouteStop(id: string): Promise<HunterState>;
    assignCallerUserRole(user: Principal, role: UserRole): Promise<void>;
    beginEmailVerification(name: string, email: string, phone: string | null, channel: DeliveryChannel): Promise<Result>;
    confirmEmailCode(code: string): Promise<Result_1>;
    execute(qJson: string): Promise<Result__1>;
    getApiDoc(): Promise<string>;
    getCallerUserRole(): Promise<UserRole>;
    getLocalCategories(center: Location, radiusMeters: bigint): Promise<Array<CategoryPopularity>>;
    getMyHunterState(): Promise<HunterState>;
    getOnboardingStatus(): Promise<OnboardingStatus>;
    getVendorDetails(id: string): Promise<Vendor | null>;
    isCallerAdmin(): Promise<boolean>;
    isTwilioConfigured(): Promise<boolean>;
    listNearbyVendors(center: Location, radiusMeters: bigint): Promise<Array<Vendor>>;
    recordMyVendorView(id: string): Promise<HunterState>;
    removeMyRouteStop(id: string): Promise<HunterState>;
    resendEmailCode(): Promise<Result>;
    schema(): Promise<string>;
    setMyFavorite(id: string, saved: boolean): Promise<HunterState>;
    setTwilioConfig(accountSid: string, keySid: string, keySecret: string, fromNumber: string): Promise<void>;
}

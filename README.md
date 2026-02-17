# Carrier Integration Service

A TypeScript-based carrier rate integration service that provides a unified interface for retrieving shipping rates from multiple carriers (starting with UPS). The service handles authentication, request mapping, error handling, and response normalization.

## Project Overview

This is a **takehome assignment** implementing a carrier integration system that:

- ✅ Integrates with carrier APIs (UPS) to fetch shipping rates
- ✅ Provides a unified `Carrier` interface for extensibility to other carriers
- ✅ Handles OAuth 2.0 authentication with automatic token caching and refresh
- ✅ Maps internal domain models to carrier-specific API formats
- ✅ Normalizes carrier responses into consistent `RateQuote` objects
- ✅ Implements comprehensive error handling with structured error codes
- ✅ Includes extensive integration tests covering success and error scenarios

## Architecture

### Core Components

```
src/
├── carriers/
│   ├── carrier.ts              # Carrier interface
│   └── ups/
│       ├── ups.client.ts       # UPS carrier implementation
│       ├── ups.auth.ts         # OAuth 2.0 token management
│       └── ups.mapper.ts       # Request/response mapping
├── domain/
│   ├── address.ts              # Address domain model (Zod schema)
│   ├── package.ts              # Package domain model (weight, dimensions)
│   ├── rate-request.ts         # Rate request domain model
│   ├── rate-quote.ts           # Rate quote normalized response
│   └── carrier-error.ts        # Custom error handling
├── config/
│   └── config.ts               # Configuration management (dotenv + Zod)
└── index.ts                    # Entry point
```

### Design Patterns

#### 1. **Carrier Interface** (Strategy Pattern)

```typescript
interface Carrier {
  readonly name: string;
  getRates(request: RateRequest): Promise<RateQuote[]>;
}
```

Allows easy addition of new carriers (FedEx, DHL, etc.) by implementing the interface.

#### 2. **Dependency Injection**

`UpsClient` accepts:

- `UpsAuthService` for token management
- `AxiosInstance` for HTTP requests

Enables easy testing with mock implementations.

#### 3. **Token Caching & Refresh**

`UpsAuthService` automatically:

- Caches valid tokens
- Refreshes expired tokens (with 30-second safety buffer)
- Reduces unnecessary authentication calls

#### 4. **Error Mapping**

Converts low-level axios errors to structured `CarrierError` objects:

```typescript
export type CarrierErrorCode =
  | "VALIDATION_ERROR"
  | "AUTH_ERROR"
  | "NETWORK_ERROR"
  | "TIMEOUT"
  | "RATE_LIMIT"
  | "NOT_FOUND"
  | "BAD_RESPONSE"
  | "CARRIER_ERROR"
  | "UNKNOWN_ERROR";
```

## Data Models

### RateRequest

Input domain model for rate quote requests:

```typescript
interface RateRequest {
  shipmentDate?: string; // ISO 8601 datetime
  origin: Address;
  destination: Address;
  packages: Package[]; // Must have at least 1
  serviceCode?: string; // e.g., "03" for UPS Ground
  currency?: string; // ISO 4217 code (default: "USD")
}
```

### Address

```typescript
interface Address {
  name: string;
  company?: string;
  street1: string;
  street2?: string;
  city: string;
  state: string; // ISO subdivision code
  postalCode: string;
  country: string; // ISO 3166-1 alpha-2
  phone?: string;
  email?: string;
}
```

### Package

```typescript
interface Package {
  weight: Weight; // value + unit (LB, KG)
  dimensions?: Dimensions; // length, width, height
  insuredValue?: Money; // optional insurance
}
```

### RateQuote (Normalized Output)

```typescript
interface RateQuote {
  carrier: string; // "UPS"
  serviceCode: string; // "03"
  serviceName: string; // "UPS Ground"
  totalCharge: Money; // { amount: number, currency: string }
  baseCharge?: Money;
  taxes?: Money;
  estimatedDeliveryDate?: string;
  metadata?: Record<string, any>; // Raw carrier response
}
```

## API Integration

### UPS Integration

#### Authentication Flow

1. **OAuth 2.0 Client Credentials**
   - Endpoint: `POST /security/v1/oauth/token`
   - Auth: Basic auth with `clientId` and `clientSecret`
   - Response: `{ access_token, expires_in, token_type }`
   - Token caching with 30-second safety buffer

#### Rate Request Flow

1. **Normalize internal `RateRequest` → UPS API format**
   - Maps addresses, packages, and service codes
   - Converts weight units (LB, KG)
   - Sets packaging type to "02" (customer supplied)

2. **POST `/api/rating/v1/Rate`**
   - Authorization: `Bearer {token}`
   - Content-Type: `application/json`

3. **Parse response → normalize to `RateQuote[]`**
   - Extracts service code and description
   - Converts string charges to numbers
   - Falls back to defaults for missing fields

## Error Handling

### Error Flow

```
Axios Error
    ↓
┌─────────────────────────────────────────┐
│ Check error type and HTTP status        │
├─────────────────────────────────────────┤
│ 401      → AUTH_ERROR                   │
│ 429      → RATE_LIMIT                   │
│ 5xx      → CARRIER_ERROR                │
│ ECONNABORTED → TIMEOUT                  │
│ No response → NETWORK_ERROR             │
│ Bad response → BAD_RESPONSE             │
└─────────────────────────────────────────┘
    ↓
CarrierError
├── carrier: "UPS"
├── code: CarrierErrorCode
├── message: string
├── httpStatus?: number
├── details?: unknown (raw API response)
└── cause?: unknown (original error)
```

### CarrierError Structure

```typescript
class CarrierError extends Error {
  carrier: string;
  code: CarrierErrorCode;
  httpStatus?: number;
  details?: unknown;
  cause?: unknown;
}
```

## Configuration

Environment variables (`.env`):

```bash
NODE_ENV=development|test|production
UPS_CLIENT_ID=your-ups-client-id
UPS_CLIENT_SECRET=your-ups-client-secret
UPS_BASE_URL=https://api.ups.com
```

Configuration is validated with **Zod** at startup:

- All required fields must be present
- UPS_BASE_URL must be a valid URL
- Invalid config causes process exit with detailed error messages

## Testing

### Test Coverage

**Integration Tests** (7 test suites, 60+ test cases):

1. **UPS Client Tests** (`ups.integration.test.ts`)
   - ✅ Successful rate quote retrieval
   - ✅ Multiple rated shipments
   - ✅ Token caching and reuse
   - ✅ Metadata preservation
   - ✅ Error handling (401, 429, 5xx, timeouts, network errors)
   - ✅ Request mapping (service codes, multiple packages)

2. **Data Mapping Tests** (`mapping-and-e2e.test.ts`)
   - ✅ RateRequest → UPS API format mapping
   - ✅ UPS response → RateQuote normalization
   - ✅ End-to-end flows (domestic, international, multi-package)
   - ✅ Error chain validation

3. **Validation & Edge Cases** (`validation-and-edge-cases.test.ts`)
   - ✅ Optional and required fields
   - ✅ Missing service descriptions
   - ✅ Large charge amounts
   - ✅ Fractional pennies
   - ✅ Authorization headers
   - ✅ Package dimensions and insured values

4. **Success Scenarios** (`ups/success.test.ts`)
   - ✅ Full rate request → response flow
   - ✅ Payload validation
   - ✅ Response normalization

5. **Token Management** (`carrier.token-reuse.spec.ts`)
   - ✅ Token reuse across requests
   - ✅ Single authentication call for multiple rate requests

6. **Token Expiry** (`ups-carrier.token-expiry-refresh.test.ts`)
   - ✅ Automatic token refresh after expiry
   - ✅ Fake timers for time manipulation

7. **Error Scenarios**
   - **400 Errors** (`ups/400-error-mapping.test.ts`): Bad requests mapped to CARRIER_ERROR
   - **500 Errors** (`ups/500-error-mapping.test.ts`): Server errors mapped to CARRIER_ERROR
   - **Timeouts** (`ups/timeout-handling.test.ts`): Connection timeouts mapped to TIMEOUT

### Running Tests

```bash
# Run all tests
pnpm test

# Watch mode
pnpm test:watch

# Coverage (if configured)
pnpm test -- --coverage
```

### Test Infrastructure

- **Framework**: Vitest (modern, TypeScript-native)
- **Mocking**: `vi.mock()` for axios
- **Time Control**: `vi.useFakeTimers()` for token expiry tests
- **Dependency Injection**: Mocked services injected via constructor

## Project Structure

```
├── src/
│   ├── carriers/
│   │   ├── carrier.ts
│   │   └── ups/
│   │       ├── ups.auth.ts
│   │       ├── ups.client.ts
│   │       └── ups.mapper.ts
│   ├── config/
│   │   └── config.ts
│   ├── domain/
│   │   ├── address.ts
│   │   ├── carrier-error.ts
│   │   ├── package.ts
│   │   ├── rate-quote.ts
│   │   └── rate-request.ts
│   └── index.ts
├── tests/
│   ├── setup.ts           # Vitest setup (axios mock)
│   └── integration/       # All integration tests
│       ├── ups/
│       │   ├── 400-error-mapping.test.ts
│       │   ├── 500-error-mapping.test.ts
│       │   ├── success.test.ts
│       │   └── timeout-handling.test.ts
│       ├── ups.integration.test.ts
│       ├── mapping-and-e2e.test.ts
│       ├── validation-and-edge-cases.test.ts
│       ├── carrier.token-reuse.spec.ts
│       └── ups-carrier.token-expiry-refresh.test.ts
├── .env.example
├── .env
├── eslint.config.js
├── package.json
├── pnpm-lock.yaml
├── tsconfig.json
├── vitest.config.ts
└── README.md (this file)
```

## Installation & Setup

### Prerequisites

- Node.js 18+
- pnpm (or npm/yarn)

### Installation

```bash
# Install dependencies
pnpm install

# Copy environment template
cp .env.example .env

# Configure with UPS credentials
# Edit .env with your UPS API credentials
```

### How To Run

```bash
# Run test
pnpm test
```

## Usage Example

```typescript
import { UpsClient } from "./src/carriers/ups/ups.client";
import { UpsAuthService } from "./src/carriers/ups/ups.auth";
import axios from "axios";

// Initialize services
const httpClient = axios.create({
  baseURL: "https://api.ups.com",
  timeout: 15000,
});

const authService = new UpsAuthService(httpClient);
const upsClient = new UpsClient(authService, httpClient);

// Create rate request
const request = {
  origin: {
    name: "John Shipper",
    street1: "123 Main St",
    city: "New York",
    state: "NY",
    postalCode: "10001",
    country: "US",
  },
  destination: {
    name: "Jane Recipient",
    street1: "456 Oak Ave",
    city: "Los Angeles",
    state: "CA",
    postalCode: "90001",
    country: "US",
  },
  packages: [
    {
      weight: { value: 5, unit: "LB" },
      dimensions: {
        length: 10,
        width: 8,
        height: 6,
        unit: "IN",
      },
    },
  ],
};

// Get rates
try {
  const rates = await upsClient.getRates(request);
  console.log("Available shipping options:", rates);

  rates.forEach((rate) => {
    console.log(`${rate.serviceName}: $${rate.totalCharge.amount}`);
  });
} catch (error) {
  if (error instanceof CarrierError) {
    console.error(`Carrier Error (${error.code}):`, error.message);
    console.error("HTTP Status:", error.httpStatus);
    console.error("Details:", error.details);
  } else {
    console.error("Unexpected error:", error);
  }
}
```

## Extensibility

### Adding a New Carrier (e.g., FedEx)

1. **Create carrier directory**: `src/carriers/fedex/`

2. **Implement the `Carrier` interface**:

```typescript
// fedex.client.ts
export class FedexClient implements Carrier {
  readonly name = "FedEx";

  async getRates(request: RateRequest): Promise<RateQuote[]> {
    // Implementation
  }
}
```

3. **Add tests**: Follow the same test patterns in `tests/integration/fedex/`

4. **Update configuration**: Add FedEx credentials to `.env` and `config.ts`

## Key Features

- ✅ **TypeScript**: Full type safety with Zod validation
- ✅ **Modular Architecture**: Easy to extend with new carriers
- ✅ **Token Management**: Automatic caching and expiry handling
- ✅ **Robust Error Handling**: Structured, typed error codes
- ✅ **Comprehensive Testing**: 60+ integration tests
- ✅ **Request/Response Mapping**: Seamless conversion between domains
- ✅ **Configuration Management**: Environment-based with validation
- ✅ **Production Ready**: Handles timeouts, retries, and edge cases

## Dependencies

### Production

- `axios`: HTTP client
- `dotenv`: Environment variable management
- `zod`: Runtime schema validation

### Development

- `typescript`: Type safety
- `vitest`: Test runner
- `eslint`: Code linting
- `prettier`: Code formatting

## License

ISC

---

**Status**: ✅ All deliverables completed with comprehensive test coverage

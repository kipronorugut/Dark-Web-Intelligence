/**
 * DarkWave Configuration
 * Centralized configuration management
 * All values should be set via environment variables or defaults
 */

interface DatabaseConfig {
  host: string;
  port: number;
  database: string;
  user: string;
  password: string;
  ssl: boolean;
  maxConnections: number;
}

interface DataLakeConfig {
  endpoint: string;
  accessKey: string;
  secretKey: string;
  bucket: string;
  region: string;
  useSSL: boolean;
}

interface RedisConfig {
  host: string;
  port: number;
  password?: string;
  db: number;
}

interface APIConfig {
  port: number;
  host: string;
  jwtSecret: string;
  jwtExpiry: string;
  rateLimitMax: number;
  rateLimitWindow: number;
}

interface MCPConfig {
  port: number;
  host: string;
  name: string;
  version: string;
}

interface LoggingConfig {
  level: string;
  pretty: boolean;
  destination?: string;
}

interface SecurityConfig {
  encryptionKey: string;
  enableCredentialDecryption: boolean;
  credentialAccessRoles: string[];
}

interface CacheConfig {
  enabled: boolean;
  defaultTTL: number;
  redis: {
    host: string;
    port: number;
    db: number;
  };
}

interface AppConfig {
  env: 'development' | 'staging' | 'production';
  nodeEnv: string;
  database: DatabaseConfig;
  dataLake: DataLakeConfig;
  redis: RedisConfig;
  api: APIConfig;
  mcp: MCPConfig;
  logging: LoggingConfig;
  security: SecurityConfig;
  cache: CacheConfig;
  enableGraphDB: boolean;
  enableVectorDB: boolean;
}

function getEnv(key: string, defaultValue?: string): string {
  const value = process.env[key];
  if (!value && !defaultValue) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value || defaultValue!;
}

function getEnvNumber(key: string, defaultValue: number): number {
  const value = process.env[key];
  return value ? parseInt(value, 10) : defaultValue;
}

function getEnvBoolean(key: string, defaultValue: boolean): boolean {
  const value = process.env[key];
  return value ? value === 'true' : defaultValue;
}

export const config: AppConfig = {
  env: (process.env.NODE_ENV as any) || 'development',
  nodeEnv: process.env.NODE_ENV || 'development',

  database: {
    host: getEnv('DB_HOST', 'localhost'),
    port: getEnvNumber('DB_PORT', 5432),
    database: getEnv('DB_NAME', 'darkwave'),
    user: getEnv('DB_USER', 'postgres'),
    password: getEnv('DB_PASSWORD', 'postgres'),
    ssl: getEnvBoolean('DB_SSL', false),
    maxConnections: getEnvNumber('DB_MAX_CONNECTIONS', 20),
  },

  dataLake: {
    endpoint: getEnv('DATA_LAKE_ENDPOINT', 'localhost:9000'),
    accessKey: getEnv('DATA_LAKE_ACCESS_KEY', 'minioadmin'),
    secretKey: getEnv('DATA_LAKE_SECRET_KEY', 'minioadmin'),
    bucket: getEnv('DATA_LAKE_BUCKET', 'darkwave-raw'),
    region: getEnv('DATA_LAKE_REGION', 'us-east-1'),
    useSSL: getEnvBoolean('DATA_LAKE_SSL', false),
  },

  redis: {
    host: getEnv('REDIS_HOST', 'localhost'),
    port: getEnvNumber('REDIS_PORT', 6379),
    password: process.env.REDIS_PASSWORD, // Optional
    db: getEnvNumber('REDIS_DB', 0),
  },

  api: {
    port: getEnvNumber('API_PORT', 3001),
    host: getEnv('API_HOST', '0.0.0.0'),
    jwtSecret: getEnv('JWT_SECRET', 'change-me-in-production'),
    jwtExpiry: getEnv('JWT_EXPIRY', '7d'),
    rateLimitMax: getEnvNumber('RATE_LIMIT_MAX', 100),
    rateLimitWindow: getEnvNumber('RATE_LIMIT_WINDOW', 60000),
  },

  mcp: {
    port: getEnvNumber('MCP_PORT', 3001),
    host: getEnv('MCP_HOST', '0.0.0.0'),
    name: 'DarkWave Intelligence',
    version: '0.1.0',
  },

  logging: {
    level: getEnv('LOG_LEVEL', 'info'),
    pretty: getEnvBoolean('LOG_PRETTY', true),
    destination: process.env.LOG_DESTINATION,
  },

  security: {
    encryptionKey: getEnv('ENCRYPTION_KEY', 'development-key-change-in-production-32-chars-min'),
    enableCredentialDecryption: getEnvBoolean('ENABLE_CREDENTIAL_DECRYPTION', true),
    credentialAccessRoles: (process.env.CREDENTIAL_ACCESS_ROLES || 'admin,analyst').split(','),
  },

  cache: {
    enabled: getEnvBoolean('CACHE_ENABLED', true),
    defaultTTL: getEnvNumber('CACHE_DEFAULT_TTL', 3600),
    redis: {
      host: getEnv('REDIS_HOST', 'localhost'),
      port: getEnvNumber('REDIS_PORT', 6379),
      db: getEnvNumber('CACHE_REDIS_DB', 1),
    },
  },

  enableGraphDB: getEnvBoolean('ENABLE_GRAPH_DB', false),
  enableVectorDB: getEnvBoolean('ENABLE_VECTOR_DB', false),
};

export default config;



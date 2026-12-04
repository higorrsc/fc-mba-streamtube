export const AUTH_COOKIES = {
  ACCESS_TOKEN: 'access_token',
  REFRESH_TOKEN: 'refresh_token',
} as const;

export const COOKIE_PATHS = {
  ACCESS_TOKEN: '/',
  REFRESH_TOKEN: '/auth',
} as const;

export const IS_PUBLIC_KEY = 'isPublic';

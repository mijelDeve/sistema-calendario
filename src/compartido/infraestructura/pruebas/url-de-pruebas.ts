/** Base de datos de las pruebas de integración. Nunca la de desarrollo. */
export const URL_DE_PRUEBAS =
  process.env.TEST_DATABASE_URL ??
  'postgresql://calendario:calendario@localhost:5512/calendario_test';

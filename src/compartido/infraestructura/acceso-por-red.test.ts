import { describe, expect, it } from 'vitest';
import { leerHosts, rechazar } from './acceso-por-red';

const hosts = leerHosts(' 100.64.0.1, Calendario.mi-vpn.ts.net ,');
const pedir = (host: string | null, metodo = 'GET', origen: string | null = null) =>
  rechazar({ host, metodo, origen }, hosts);

describe('acceso por red', () => {
  it.each(['localhost:3900', '127.0.0.1:3000', '100.64.0.1:3900', 'calendario.mi-vpn.ts.net'])(
    'acepta el host configurado %s',
    (host) => expect(pedir(host)).toBeNull(),
  );

  it.each([
    'malo.com',
    '100.64.0.2:3900',
    'localhost.malo.com',
    'malo.com@localhost',
    'localhost/x',
    '',
    null,
  ])('rechaza el host %s', (host) => expect(pedir(host)).toBe('host'));

  it('sin APP_HOSTS solo acepta esta máquina', () => {
    const locales = leerHosts(undefined);
    expect([...locales]).toEqual(['localhost', '127.0.0.1']);
  });

  it('acepta escribir desde la propia app, también detrás de HTTPS', () => {
    expect(pedir('localhost:3900', 'POST', 'http://localhost:3900')).toBeNull();
    expect(
      pedir('calendario.mi-vpn.ts.net', 'PATCH', 'https://calendario.mi-vpn.ts.net'),
    ).toBeNull();
  });

  it.each(['http://malo.com', 'http://localhost:3300', 'null', 'file://localhost:3900', null])(
    'rechaza escribir con el origen %s',
    (origen) => expect(pedir('localhost:3900', 'POST', origen)).toBe('origen'),
  );
});

const test = require('node:test');
const assert = require('node:assert/strict');

function validarIdPositivo(valor) {
    const num = Number(valor);
    return Number.isInteger(num) && num > 0;
}

function normalizarCorreo(correo) {
    if (typeof correo !== 'string' || !correo.trim()) {
        return null;
    }
    return correo.trim().toLowerCase();
}

function resolverEstado(estado, estadoActual = true) {
    return typeof estado === 'boolean' ? estado : estadoActual;
}

test('validarIdPositivo acepta enteros positivos y rechaza inválidos', () => {
    assert.equal(validarIdPositivo(1), true);
    assert.equal(validarIdPositivo('15'), true);
    assert.equal(validarIdPositivo(0), false);
    assert.equal(validarIdPositivo(-3), false);
    assert.equal(validarIdPositivo('abc'), false);
});

test('normalizarCorreo limpia espacios y convierte a minúsculas', () => {
    assert.equal(normalizarCorreo('  Medico.Salud360@Correo.COM  '), 'medico.salud360@correo.com');
    assert.equal(normalizarCorreo('   '), null);
    assert.equal(normalizarCorreo(null), null);
});

test('resolverEstado respeta booleano explícito y conserva estadoActual si no viene booleano', () => {
    assert.equal(resolverEstado(false, true), false);
    assert.equal(resolverEstado(true, false), true);
    assert.equal(resolverEstado(undefined, false), false);
});
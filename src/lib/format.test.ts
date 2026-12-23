import { expect, it } from 'vitest';
import { parseCents } from './format';

it.each([
  ['1.500,00', 150_000],
  ['1.500', 150_000],
  ['1.234.567,89', 123_456_789],
  ['1500,5', 150_050],
  ['1500.50', 150_050],
  ['0,50', 50],
  ['0.50', 50],
  [' 10 ', 1_000],
])('lê o preço "%s" como %i centavos', (text, cents) => {
  expect(parseCents(text)).toBe(cents);
});

it.each(['0.500', '0.500,00', '012.500', '1,234', '1.50,00', '-5', 'abc', ''])('recusa o preço "%s"', (text) => {
  expect(parseCents(text)).toBeNull();
});

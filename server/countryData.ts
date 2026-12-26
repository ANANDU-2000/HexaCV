/**
 * Read-only country reference data, built from shared/countriesData.ts. It is
 * versioned with the code, so it needs no database.
 */
import {
  ALL_COUNTRIES,
  AUSTRALIAN_STATES,
  CANADIAN_PROVINCES,
  DEFAULT_ATS_RULES,
  GERMAN_STATES,
  INDIAN_DISTRICTS,
  INDIAN_STATES,
  SAUDI_REGIONS,
  UAE_EMIRATES,
  UK_COUNTRIES,
  US_STATES,
} from "../shared/countriesData";

const countries = ALL_COUNTRIES.map((c, i) => ({ id: i + 1, ...c }));

const byCode = (code: string) =>
  countries.find(c => c.code.toUpperCase() === code.toUpperCase());

const byRef = (ref: string | number) =>
  typeof ref === "number" ? countries.find(c => c.id === ref) : byCode(ref);

const states: Array<{ id: number; countryId: number; name: string }> = [];
const districts: Array<{ id: number; stateId: number; name: string }> = [];

for (const [code, names] of [
  ["IN", INDIAN_STATES],
  ["US", US_STATES],
  ["GB", UK_COUNTRIES],
  ["CA", CANADIAN_PROVINCES],
  ["AE", UAE_EMIRATES],
  ["AU", AUSTRALIAN_STATES],
  ["DE", GERMAN_STATES],
  ["SA", SAUDI_REGIONS],
] as const) {
  const country = byCode(code);
  if (!country) continue;
  for (const name of names) {
    const stateId = states.length + 1;
    states.push({ id: stateId, countryId: country.id, name });
    for (const district of code === "IN" ? INDIAN_DISTRICTS[name] ?? [] : []) {
      districts.push({ id: districts.length + 1, stateId, name: district });
    }
  }
}

export async function getCountries() {
  return countries.filter(c => c.isActive);
}

export async function getAllCountriesAdmin() {
  return countries;
}

export async function getStatesByCountry(ref: string | number) {
  const country = byRef(ref);
  return country ? states.filter(s => s.countryId === country.id) : [];
}

export async function getDistrictsByState(stateId: number) {
  return districts.filter(d => d.stateId === stateId);
}

/** No city data ships yet; the route stays so the form keeps working. */
export async function getCitiesByState(_stateId: number) {
  return [] as Array<{ id: number; stateId: number; name: string }>;
}

export async function getCountrySettings(ref: string | number) {
  const country = byRef(ref);
  if (!country) return null;
  return {
    id: country.id,
    countryId: country.id,
    dateFormat: country.dateFormat,
    addressFormat: country.addressFormat,
    resumeStyle: country.isPriority
      ? "Executive Tailored"
      : "Generic Professional",
    languagePreferences: ["en"],
  };
}

export async function getCountryAtsRules(
  sourceCode: string,
  targetCode: string
) {
  const source = byCode(sourceCode);
  const target = byCode(targetCode);
  if (!source || !target) return null;
  const rule = DEFAULT_ATS_RULES.find(
    r =>
      r.sourceCountryCode === source.code &&
      r.targetCountryCode === target.code
  );
  return rule
    ? {
        sourceCountryCode: source.code,
        targetCountryCode: target.code,
        keywords: rule.keywords,
        preferredFormatting: rule.preferredFormatting,
        regionalHiringExpectations: rule.regionalHiringExpectations,
        regionalTerminology: rule.regionalTerminology,
      }
    : null;
}

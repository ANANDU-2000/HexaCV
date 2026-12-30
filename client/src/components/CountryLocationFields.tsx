import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { selectClass } from '@/components/jobs/parts';
import { cn } from '@/lib/utils';
import { Input } from '@/shared/ui/input';

interface CountryLocationFieldsProps {
  countryCode: string;
  locationFields: Record<string, string>;
  phone: string;
  onCountryChange: (code: string) => void;
  onLocationFieldChange: (fields: Record<string, string>) => void;
  onPhoneChange: (phone: string) => void;
  onLocationStringChange: (formatted: string) => void;
  
  // Target country additions
  targetCountryCode?: string;
  onTargetCountryChange?: (code: string) => void;

  // Raw location
  location?: string;
}

export default function CountryLocationFields({
  countryCode,
  locationFields,
  phone,
  onCountryChange,
  onLocationFieldChange,
  onPhoneChange,
  onLocationStringChange,
  targetCountryCode = '',
  onTargetCountryChange,
  location = '',
}: CountryLocationFieldsProps) {
  const [countriesList, setCountriesList] = useState<any[]>([]);
  const [statesList, setStatesList] = useState<any[]>([]);
  const [districtsList, setDistrictsList] = useState<any[]>([]);
  
  const [phoneError, setPhoneError] = useState<string | null>(null);

  // Fetch countries list from API
  useEffect(() => {
    const fetchCountries = async () => {
      try {
        const res = await fetch('/countries');
        if (res.ok) {
          const data = await res.json();
          setCountriesList(data);
        }
      } catch (err) {
        console.error('Failed to fetch countries list:', err);
      }
    };
    fetchCountries();
  }, []);

  // Fetch states/provinces list when current country code changes
  useEffect(() => {
    if (!countryCode) {
      setStatesList([]);
      setDistrictsList([]);
      return;
    }
    const fetchStates = async () => {
      try {
        const res = await fetch(`/countries/${countryCode}/states`);
        if (res.ok) {
          const data = await res.json();
          setStatesList(data);
          setDistrictsList([]); // clear districts on country switch
        }
      } catch (err) {
        console.error('Failed to fetch states list:', err);
      }
    };
    fetchStates();
  }, [countryCode]);

  // Fetch districts when state selection changes (India specific)
  const selectedStateObj = useMemo(() => {
    return statesList.find(s => s.name === locationFields.state);
  }, [statesList, locationFields.state]);

  useEffect(() => {
    if (!selectedStateObj || countryCode !== 'IN') {
      setDistrictsList([]);
      return;
    }
    const fetchDistricts = async () => {
      try {
        const res = await fetch(`/states/${selectedStateObj.id}/districts`);
        if (res.ok) {
          const data = await res.json();
          setDistrictsList(data);
        }
      } catch (err) {
        console.error('Failed to fetch districts:', err);
      }
    };
    fetchDistricts();
  }, [selectedStateObj, countryCode]);

  const selectedCountry = useMemo(() => countriesList.find((c) => c.code === countryCode), [countriesList, countryCode]);

  const priorityCountries = useMemo(() => countriesList.filter((c) => c.isPriority), [countriesList]);
  const otherCountries = useMemo(() => countriesList.filter((c) => !c.isPriority), [countriesList]);

  // Address Composition
  const composeAddress = (country: any, fields: Record<string, string>) => {
    if (!country) return Object.values(fields).filter(Boolean).join(', ');
    let formatted = country.addressFormat;
    
    formatted = formatted.replace(/{state}/g, fields.state || '');
    formatted = formatted.replace(/{district}/g, fields.district || '');
    formatted = formatted.replace(/{city}/g, fields.city || '');
    formatted = formatted.replace(/{postalCode}/g, fields.postalCode || '');
    formatted = formatted.replace(/{country}/g, country.name || '');

    // Clean formatting syntax
    return formatted
      .replace(/,\s*,/g, ',')
      .replace(/\s+-\s*$/g, '')
      .replace(/-\s*$/g, '')
      .replace(/,\s*$/g, '')
      .replace(/^\s*,\s*/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  };

  // Phone Validation
  const validatePhone = (num: string, country: any) => {
    if (!num || !country || !country.phoneRegex) {
      setPhoneError(null);
      return;
    }
    const local = num.startsWith(country.dialCode)
      ? num.slice(country.dialCode.length).trim()
      : num.trim();
    
    if (!local) {
      setPhoneError(null);
      return;
    }

    const regex = new RegExp(country.phoneRegex);
    if (!regex.test(local)) {
      setPhoneError(`Invalid format for ${country.name}. Pattern: ${country.phoneFormat}`);
    } else {
      setPhoneError(null);
    }
  };

  // ---------------------------------------------------------------------------
  // Handlers
  // ---------------------------------------------------------------------------

  const handleCountrySelect = (code: string) => {
    const nextC = countriesList.find(c => c.code === code);
    onCountryChange(code);
    onLocationFieldChange({});
    onLocationStringChange('');

    if (nextC) {
      const oldDial = selectedCountry?.dialCode || '';
      const newDial = nextC.dialCode;
      
      let cleanPhone = phone.trim();
      if (oldDial && cleanPhone.startsWith(oldDial)) {
        cleanPhone = cleanPhone.slice(oldDial.length).trim();
      } else if (cleanPhone.startsWith(newDial)) {
        cleanPhone = cleanPhone.slice(newDial.length).trim();
      } else if (cleanPhone.startsWith('+')) {
        const match = cleanPhone.match(/^\+\d+\s*/);
        if (match) {
          cleanPhone = cleanPhone.slice(match[0].length).trim();
        }
      }
      
      onPhoneChange(newDial + ' ' + cleanPhone);
    }
  };

  const handleLocationFieldUpdate = (key: string, value: string) => {
    const updated = { ...locationFields, [key]: value };
    onLocationFieldChange(updated);
    if (selectedCountry) {
      const formatted = composeAddress(selectedCountry, updated);
      onLocationStringChange(formatted);
    }
  };

  const handlePhoneUpdate = (value: string) => {
    onPhoneChange(value);
    if (selectedCountry) {
      validatePhone(value, selectedCountry);
    }
  };

  const countryOptions = (
    <>
      <optgroup label="Common">
        {priorityCountries.map(c => <option key={c.code} value={c.code}>{c.name} ({c.dialCode})</option>)}
      </optgroup>
      <optgroup label="All countries">
        {otherCountries.map(c => <option key={c.code} value={c.code}>{c.name} ({c.dialCode})</option>)}
      </optgroup>
    </>
  );
  const stateLabel = countryCode === 'AE' ? 'Emirate' : countryCode === 'CA' ? 'Province or territory' : countryCode === 'GB' ? 'Nation' : 'State';
  const address = selectedCountry ? composeAddress(selectedCountry, locationFields) : '';

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Field label="Country you live in">
        <select className={`${selectClass} w-full`} value={countryCode} onChange={e => handleCountrySelect(e.target.value)}>
          <option value="">Choose a country</option>
          {countryOptions}
        </select>
      </Field>
      {onTargetCountryChange && (
        <Field label="Country you want to work in">
          <select className={`${selectClass} w-full`} value={targetCountryCode} onChange={e => onTargetCountryChange(e.target.value)}>
            <option value="">Same country</option>
            {countryOptions}
          </select>
        </Field>
      )}

      <Field label={selectedCountry ? `Phone number (${selectedCountry.dialCode})` : 'Phone number'}>
        <Input
          id="country-phone"
          type="tel"
          autoComplete="tel"
          value={selectedCountry && phone.startsWith(selectedCountry.dialCode) ? phone.slice(selectedCountry.dialCode.length).trim() : phone}
          placeholder={selectedCountry?.phoneFormat || '+91 98765 43210'}
          aria-invalid={!!phoneError}
          onChange={e => handlePhoneUpdate(selectedCountry ? `${selectedCountry.dialCode} ${e.target.value}` : e.target.value)}
        />
        {selectedCountry && phoneError && <span className="block text-sm text-warning">{phoneError}</span>}
      </Field>

      {!selectedCountry && (
        <Field label="City, state, country">
          <Input id="raw-location" value={location} placeholder="Kochi, Kerala, India" onChange={e => onLocationStringChange(e.target.value)} />
        </Field>
      )}

      {selectedCountry && (
        <>
          <Field label={statesList.length > 0 ? stateLabel : 'State or province'}>
            {statesList.length > 0 ? (
              <select className={`${selectClass} w-full`} value={locationFields.state || ''} onChange={e => handleLocationFieldUpdate('state', e.target.value)}>
                <option value="">Choose</option>
                {statesList.map(st => <option key={st.id} value={st.name}>{st.name}</option>)}
              </select>
            ) : (
              <Input value={locationFields.state || ''} onChange={e => handleLocationFieldUpdate('state', e.target.value)} />
            )}
          </Field>
          {countryCode === 'IN' && districtsList.length > 0 && (
            <Field label="District">
              <select className={`${selectClass} w-full`} value={locationFields.district || ''} onChange={e => handleLocationFieldUpdate('district', e.target.value)}>
                <option value="">Choose</option>
                {districtsList.map(dst => <option key={dst.id} value={dst.name}>{dst.name}</option>)}
              </select>
            </Field>
          )}
          <Field label="City">
            <Input value={locationFields.city || ''} placeholder="Kochi" onChange={e => handleLocationFieldUpdate('city', e.target.value)} />
          </Field>
          {selectedCountry.postalCodeLabel !== 'N/A' && (
            <Field label={selectedCountry.postalCodeLabel}>
              <Input
                value={locationFields.postalCode || ''}
                placeholder={selectedCountry.postalCodeFormat}
                onChange={e => handleLocationFieldUpdate('postalCode', e.target.value)}
              />
            </Field>
          )}
          {Object.values(locationFields).some(Boolean) && address && (
            <p className="col-span-full text-sm text-muted-foreground">
              On your CV: <span className="font-medium text-foreground">{address}</span>
            </p>
          )}
        </>
      )}
    </div>
  );
}

function Field({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <label className={cn('block space-y-1.5', className)}>
      <span className="block text-sm font-medium">{label}</span>
      {children}
    </label>
  );
}

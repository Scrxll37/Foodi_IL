import React, { useState, useRef, useEffect } from "react";
import { COUNTRY_CODES } from "../lib/countryCodes";

interface PhoneCountryInputProps {
  countryCode: string;
  onCountryCodeChange: (code: string) => void;
  phoneNumber: string;
  onPhoneNumberChange: (phone: string) => void;
  placeholder?: string;
  required?: boolean;
  autoFocus?: boolean;
  error?: string;
}

interface CountryPhoneRule {
  minDigits: number;
  maxDigits: number;
  regex: RegExp;
  example: string;
}

const COUNTRY_PHONE_RULES: Record<string, CountryPhoneRule> = {
  "+212": {
 
    minDigits: 9,
    maxDigits: 10,
    regex: /^(?:0[567]\d{8}|[567]\d{8})$/,
    example: "06 12 34 56 78 ou 6 12 34 56 78"
  },
  "+33": {
    minDigits: 9,
    maxDigits: 10,
    regex: /^(?:0[1-9]\d{8}|[1-9]\d{8})$/,
    example: "06 12 34 56 78"
  },
  "+34": {
    minDigits: 9,
    maxDigits: 9,
    regex: /^[6789]\d{8}$/,
    example: "612 34 56 78"
  },
  "+1": {
    minDigits: 10,
    maxDigits: 10,
    regex: /^[2-9]\d{9}$/,
    example: "202 555 0123"
  },
  "+44": {
    minDigits: 10,
    maxDigits: 11,
    regex: /^(?:07\d{9}|7\d{9})$/,
    example: "07123 456789"
  },
  "+213": {
    minDigits: 9,
    maxDigits: 10,
    regex: /^(?:0[567]\d{8}|[567]\d{8})$/,
    example: "05 12 34 56 78"
  },
  "+216": {
    minDigits: 8,
    maxDigits: 8,
    regex: /^[2459]\d{7}$/,
    example: "20 123 456"
  }
};

export function validatePhoneByCountry(countryCode: string, rawPhone: string): string | null {
  const digits = rawPhone.replace(/\D/g, "");

  if (!digits) {
    return "Veuillez renseigner votre numéro de téléphone.";
  }

  const rule = COUNTRY_PHONE_RULES[countryCode];
  if (rule) {
    if (countryCode === "+212") {
      if (digits.startsWith("0") && digits.length !== 10) {
        return "Numéro marocain invalide : 10 chiffres requis (ex: 06 12 34 56 78).";
      }
      if (!digits.startsWith("0") && digits.length !== 9) {
        return "Numéro marocain invalide : 9 chiffres requis sans le 0 (ex: 6 12 34 56 78).";
      }
    }

    if (!rule.regex.test(digits)) {
      return `Numéro invalide pour ${countryCode} (ex: ${rule.example}).`;
    }
    return null;
  }

   if (digits.length < 7 || digits.length > 15) {
    return "Veuillez renseigner un numéro de téléphone valide (7 à 15 chiffres).";
  }

  return null;
}

export const PhoneCountryInput: React.FC<PhoneCountryInputProps> = ({
  countryCode,
  onCountryCodeChange,
  phoneNumber,
  onPhoneNumberChange,
  placeholder = "06 12 34 56 78",
  required = false,
  autoFocus = false,
  error
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const dropdownRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const selectedCountry = COUNTRY_CODES.find((c) => c.dialCode === countryCode) || COUNTRY_CODES[0];

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      setTimeout(() => searchInputRef.current?.focus(), 50);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen]);

  const filteredCountries = COUNTRY_CODES.filter(
    (c) =>
      c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      c.dialCode.includes(searchQuery) ||
      c.code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleInputChange = (rawValue: string) => {
    const cleaned = rawValue.replace(/[^\d\s]/g, "");
    const digitsOnly = cleaned.replace(/\D/g, "");

    const rule = COUNTRY_PHONE_RULES[countryCode];
    let maxAllowedDigits = rule ? rule.maxDigits : 15;

    if (countryCode === "+212") {
      maxAllowedDigits = digitsOnly.startsWith("0") ? 10 : 9;
    }

    if (digitsOnly.length > maxAllowedDigits) {
      return;
    }

    onPhoneNumberChange(cleaned);
  };

  return (
    <div style={{ position: "relative", width: "100%", zIndex: isOpen ? 100 : 1 }} ref={dropdownRef}>
      <div
        className="auth-input-container"
        data-filled={Boolean(phoneNumber)}
        style={{ overflow: "hidden", borderColor: error ? "#EF4444" : undefined }}
      >
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="auth-phone-country-btn"
          title="Choisir l'indicatif"
        >
          <span style={{ fontSize: "1rem", lineHeight: 1 }}>{selectedCountry.flag}</span>
          <span style={{ fontVariantNumeric: "tabular-nums", color: "#111827", fontWeight: 700 }}>
            {selectedCountry.dialCode}
          </span>
          <i
            className="fa-solid fa-chevron-down"
            style={{
              fontSize: "10px",
              color: "#6B7280",
              transition: "transform 0.2s",
              transform: isOpen ? "rotate(180deg)" : "none"
            }}
          />
        </button>

        <div style={{ position: "relative", flex: 1, display: "flex", alignItems: "center", height: "100%" }}>
          <input
            type="tel"
            required={required}
            autoFocus={autoFocus}
            value={phoneNumber}
            onChange={(e) => handleInputChange(e.target.value)}
            placeholder={COUNTRY_PHONE_RULES[countryCode]?.example.split(" ou ")[0] || placeholder}
            className="auth-input-element has-right-toggle"
            style={{ paddingLeft: "12px" }}
          />
          <i
            className="fa-solid fa-phone"
            style={{
              position: "absolute",
              right: "14px",
              color: phoneNumber ? "#F25C05" : "#9CA3AF",
              fontSize: "14px",
              pointerEvents: "none",
              transition: "color 0.2s"
            }}
          />
        </div>
      </div>

      {isOpen && (
        <div className="auth-phone-dropdown">
          <div className="auth-phone-search-box">
            <i className="fa-solid fa-magnifying-glass" />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Rechercher pays ou code..."
              className="auth-phone-search-input"
            />
          </div>

          <div className="auth-phone-list">
            {filteredCountries.length === 0 ? (
              <div style={{ padding: "16px", textAlign: "center", fontSize: "0.75rem", color: "#6B7280" }}>
                Aucun pays trouvé
              </div>
            ) : (
              filteredCountries.map((c) => (
                <button
                  key={c.code + c.dialCode}
                  type="button"
                  onClick={() => {
                    onCountryCodeChange(c.dialCode);
                    setIsOpen(false);
                    setSearchQuery("");
                  }}
                  className={`auth-phone-option ${
                    selectedCountry.dialCode === c.dialCode && selectedCountry.code === c.code ? "selected" : ""
                  }`}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "8px", overflow: "hidden" }}>
                    <span style={{ fontSize: "1.1rem" }}>{c.flag}</span>
                    <span
                      style={{
                        textOverflow: "ellipsis",
                        overflow: "hidden",
                        whiteSpace: "nowrap",
                        color: "#111827",
                        fontWeight: 600
                      }}
                    >
                      {c.name}
                    </span>
                  </div>
                  <span
                    style={{
                      color: "#F25C05",
                      fontVariantNumeric: "tabular-nums",
                      marginLeft: "8px",
                      flexShrink: 0,
                      fontWeight: 700
                    }}
                  >
                    {c.dialCode}
                  </span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
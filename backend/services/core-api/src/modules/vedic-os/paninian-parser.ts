/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Paninian Computational Sanskrit Parser (Rule 12.4)
 * Deterministic Context-Free State-Machine Parsing for Corporate Identifiers
 * Replaces backtracking regex with O(n) linear state transitions.
 * Rule 12 compliant: Sub-250 lines modular service.
 */

import type { CorporateIdentifierType, PaninianValidationResult } from './vedic-os.types';

export class PaninianParser {
  private static isAlpha(c: string): boolean {
    const code = c.charCodeAt(0);
    return (code >= 65 && code <= 90) || (code >= 97 && code <= 122);
  }

  private static isDigit(c: string): boolean {
    const code = c.charCodeAt(0);
    return code >= 48 && code <= 57;
  }

  /**
   * Deterministically parses and validates an Indian Permanent Account Number (PAN).
   * Grammar: [A-Z]{3} [CPHFATBLJG] [A-Z] [0-9]{4} [A-Z] (Strict length: 10)
   */
  public static parsePAN(raw: string): PaninianValidationResult {
    const start = process.hrtime.bigint();
    const str = raw.trim().toUpperCase();

    if (str.length !== 10) {
      return this.failResult(str, 'PAN', 'PAN must be exactly 10 alphanumeric characters', start);
    }

    for (let i = 0; i < 3; i++) {
      if (!this.isAlpha(str[i])) return this.failResult(str, 'PAN', `Pos ${i + 1} must be an alphabet`, start);
    }

    const validHolders = new Set(['C', 'P', 'H', 'F', 'A', 'T', 'B', 'L', 'J', 'G']);
    if (!validHolders.has(str[3])) {
      return this.failResult(str, 'PAN', `Pos 4 (${str[3]}) is not a valid Paninian entity status code`, start);
    }

    if (!this.isAlpha(str[4])) {
      return this.failResult(str, 'PAN', 'Pos 5 must be the surname initial alphabet', start);
    }

    for (let i = 5; i < 9; i++) {
      if (!this.isDigit(str[i])) return this.failResult(str, 'PAN', `Pos ${i + 1} must be numeric`, start);
    }

    if (!this.isAlpha(str[9])) {
      return this.failResult(str, 'PAN', 'Pos 10 must be a check alphabet', start);
    }

    const duration = Number(process.hrtime.bigint() - start) / 1000;
    return {
      identifier: str,
      type: 'PAN',
      isValid: true,
      components: {
        series: str.slice(0, 3),
        status: str[3],
        holderInitial: str[4],
        sequentialNumber: str.slice(5, 9),
        checkDigit: str[9],
      },
      parsedInMicroseconds: Number(duration.toFixed(2)),
    };
  }

  /**
   * Deterministically parses a Goods and Services Tax Identification Number (GSTIN).
   * Grammar: StateCode(2d) + PAN(10c) + EntityCode(1an) + 'Z' + Checksum(1an) (Length: 15)
   */
  public static parseGSTIN(raw: string): PaninianValidationResult {
    const start = process.hrtime.bigint();
    const str = raw.trim().toUpperCase();

    if (str.length !== 15) {
      return this.failResult(str, 'GSTIN', 'GSTIN must be exactly 15 characters', start);
    }

    if (!this.isDigit(str[0]) || !this.isDigit(str[1])) {
      return this.failResult(str, 'GSTIN', 'State code (pos 1-2) must be 2 digits', start);
    }

    const stateCodeNum = Number(str.slice(0, 2));
    if (stateCodeNum < 1 || (stateCodeNum > 38 && stateCodeNum !== 97 && stateCodeNum !== 99)) {
      return this.failResult(str, 'GSTIN', `Invalid Indian state code: ${str.slice(0, 2)}`, start);
    }

    const panPart = str.slice(2, 12);
    const panResult = this.parsePAN(panPart);
    if (!panResult.isValid) {
      return this.failResult(str, 'GSTIN', `Embedded PAN error: ${panResult.errorReason}`, start);
    }

    if (!this.isAlpha(str[12]) && !this.isDigit(str[12])) {
      return this.failResult(str, 'GSTIN', 'Pos 13 must be alphanumeric entity index', start);
    }

    if (str[13] !== 'Z') {
      return this.failResult(str, 'GSTIN', 'Pos 14 must be constant Z', start);
    }

    const duration = Number(process.hrtime.bigint() - start) / 1000;
    return {
      identifier: str,
      type: 'GSTIN',
      isValid: true,
      components: {
        stateCode: str.slice(0, 2),
        embeddedPan: panPart,
        entityNumber: str[12],
        defaultZ: 'Z',
        checksum: str[14],
      },
      parsedInMicroseconds: Number(duration.toFixed(2)),
    };
  }

  /**
   * Deterministically parses a Corporate Identification Number (CIN).
   * Grammar: ListedStatus(1a) + IndustryCode(5d) + State(2a) + Year(4d) + Type(3a) + RegNum(6d) (Length: 21)
   */
  public static parseCIN(raw: string): PaninianValidationResult {
    const start = process.hrtime.bigint();
    const str = raw.trim().toUpperCase();

    if (str.length !== 21) {
      return this.failResult(str, 'CIN', 'CIN must be exactly 21 characters', start);
    }

    if (str[0] !== 'U' && str[0] !== 'L') {
      return this.failResult(str, 'CIN', 'Pos 1 must be U (Unlisted) or L (Listed)', start);
    }

    for (let i = 1; i <= 5; i++) {
      if (!this.isDigit(str[i])) return this.failResult(str, 'CIN', 'Pos 2-6 must be 5-digit industry code', start);
    }

    if (!this.isAlpha(str[6]) || !this.isAlpha(str[7])) {
      return this.failResult(str, 'CIN', 'Pos 7-8 must be 2-letter state code', start);
    }

    for (let i = 8; i <= 11; i++) {
      if (!this.isDigit(str[i])) return this.failResult(str, 'CIN', 'Pos 9-12 must be 4-digit incorporation year', start);
    }

    const validCompanyTypes = new Set(['PTC', 'PLC', 'OPC', 'SGC', 'FTC', 'GAP', 'NPL', 'ULL']);
    const companyType = str.slice(12, 15);
    if (!validCompanyTypes.has(companyType)) {
      return this.failResult(str, 'CIN', `Pos 13-15 (${companyType}) is not a recognized company class`, start);
    }

    for (let i = 15; i < 21; i++) {
      if (!this.isDigit(str[i])) return this.failResult(str, 'CIN', `Pos ${i + 1} must be numeric registration digit`, start);
    }

    const duration = Number(process.hrtime.bigint() - start) / 1000;
    return {
      identifier: str,
      type: 'CIN',
      isValid: true,
      components: {
        listingStatus: str[0] === 'L' ? 'LISTED' : 'UNLISTED',
        industryCode: str.slice(1, 6),
        stateCode: str.slice(6, 8),
        incorporationYear: str.slice(8, 12),
        companyType,
        registrationNumber: str.slice(15, 21),
      },
      parsedInMicroseconds: Number(duration.toFixed(2)),
    };
  }

  private static failResult(
    identifier: string,
    type: CorporateIdentifierType,
    errorReason: string,
    start: bigint
  ): PaninianValidationResult {
    const duration = Number(process.hrtime.bigint() - start) / 1000;
    return {
      identifier,
      type,
      isValid: false,
      components: {},
      errorReason,
      parsedInMicroseconds: Number(duration.toFixed(2)),
    };
  }
}


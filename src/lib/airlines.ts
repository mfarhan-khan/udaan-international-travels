/** Airline names by IATA code. Add more as needed. */
export const AIRLINES: Record<string, string> = {
  QR: "Qatar Airways",
  SV: "Saudia",
  PK: "PIA",
  EK: "Emirates",
  EY: "Etihad",
  FZ: "flydubai",
  G9: "Air Arabia",
  XY: "flynas",
  F3: "flyadeal",
  WY: "Oman Air",
  GF: "Gulf Air",
  KU: "Kuwait Airways",
  TK: "Turkish Airlines",
  PA: "Airblue",
  "9P": "Fly Jinnah",
  ER: "SereneAir",
  PF: "AirSial",
  J9: "Jazeera Airways",
  MS: "EgyptAir",
};

export type FlightLeg = { flight: string; code: string; cls: string };

/** Parses the "QR-619|Q;QR-1168|Q" string from listBookings. */
export function parseFlights(raw: string | null): FlightLeg[] {
  if (!raw) return [];
  return raw
    .split(";")
    .map((part) => {
      const [flight = "", cls = ""] = part.split("|");
      const code = flight.match(/^([A-Z0-9]{2})(?=[-\s]?\d)/)?.[1] ?? flight.slice(0, 2);
      return { flight, code, cls };
    })
    .filter((l) => l.flight);
}

/** Unique airlines on a booking, in flight order. */
export function airlinesOf(legs: FlightLeg[]) {
  const codes = [...new Set(legs.map((l) => l.code).filter(Boolean))];
  return codes.map((code) => ({ code, name: AIRLINES[code] ?? code }));
}

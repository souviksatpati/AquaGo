export interface ValidatedLocation {
  latitude: number | null;
  longitude: number | null;
  accuracyMeters: number | null;
  locationCapturedAt: Date | null;
}

/**
 * Validates optional GPS coordinates submitted with an address or order.
 * Rejects invalid ranges or partial coordinates (one without the other).
 */
export function validateCoordinates(input: {
  latitude?: unknown;
  longitude?: unknown;
  lat?: unknown;
  lng?: unknown;
  accuracyMeters?: unknown;
  locationCapturedAt?: unknown;
}): { ok: true; value: ValidatedLocation } | { ok: false; error: string } {
  const rawLat = input.latitude !== undefined ? input.latitude : input.lat;
  const rawLng = input.longitude !== undefined ? input.longitude : input.lng;

  const hasLat = rawLat !== undefined && rawLat !== null && rawLat !== '';
  const hasLng = rawLng !== undefined && rawLng !== null && rawLng !== '';

  if (!hasLat && !hasLng) {
    return {
      ok: true,
      value: {
        latitude: null,
        longitude: null,
        accuracyMeters: null,
        locationCapturedAt: null,
      },
    };
  }

  if (hasLat !== hasLng) {
    return { ok: false, error: 'Both latitude and longitude are required together' };
  }

  const latitude = Number(rawLat);
  const longitude = Number(rawLng);

  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    return { ok: false, error: 'Latitude must be a valid number between -90 and 90' };
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    return { ok: false, error: 'Longitude must be a valid number between -180 and 180' };
  }

  let accuracyMeters: number | null = null;
  if (input.accuracyMeters !== undefined && input.accuracyMeters !== null && input.accuracyMeters !== '') {
    const acc = Number(input.accuracyMeters);
    if (!Number.isFinite(acc) || acc < 0 || acc > 100000) {
      return { ok: false, error: 'Accuracy meters must be a non-negative number' };
    }
    accuracyMeters = acc;
  }

  let locationCapturedAt: Date | null = new Date();
  if (input.locationCapturedAt) {
    const parsed = new Date(String(input.locationCapturedAt));
    if (!Number.isNaN(parsed.getTime())) {
      locationCapturedAt = parsed;
    }
  }

  return {
    ok: true,
    value: {
      latitude,
      longitude,
      accuracyMeters,
      locationCapturedAt,
    },
  };
}

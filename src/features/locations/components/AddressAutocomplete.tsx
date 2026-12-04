import { Loader2, MapPin } from "lucide-react";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import useClickOutside from "@/hooks/useClickOutside";
import useDebounce from "@/hooks/useDebounce";
import { autocompleteGoongPlaces, getGoongPlaceDetail } from "@/features/locations/services/locationService";
import type { GoongPlacePrediction } from "@/features/locations/types";

export type SelectedAddress = {
  address: string;
  latitude: number | null;
  longitude: number | null;
  placeId: string;
};

type AddressAutocompleteProps = {
  value: string;
  onChange: (value: string) => void;
  onSelect: (address: SelectedAddress) => void;
  onManualChange?: () => void;
  label?: string;
  placeholder?: string;
  disabled?: boolean;
  resolveCoordinates?: boolean;
  language?: "vi" | "en";
};

export default function AddressAutocomplete({
  value,
  onChange,
  onSelect,
  onManualChange,
  label,
  placeholder,
  disabled = false,
  resolveCoordinates = true,
  language,
}: AddressAutocompleteProps) {
  const { t } = useTranslation(undefined, { lng: language });
  const resolvedLabel = label ?? t("addressLabel");
  const resolvedPlaceholder = placeholder ?? t("addressPlaceholder");
  const rootRef = useRef<HTMLDivElement>(null);
  const inputId = useId();
  const selectionSequence = useRef(0);
  const [isOpen, setIsOpen] = useState(false);
  const [isSearchActive, setIsSearchActive] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isSelecting, setIsSelecting] = useState(false);
  const [predictions, setPredictions] = useState<GoongPlacePrediction[]>([]);
  const [error, setError] = useState<string | null>(null);
  const debouncedValue = useDebounce(value, 350);

  useClickOutside(rootRef, () => {
    setIsOpen(false);
    setIsSearchActive(false);
  });

  useEffect(() => {
    let ignore = false;
    const query = debouncedValue.trim();

    if (!isSearchActive || query.length < 2 || disabled) {
      setPredictions([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    autocompleteGoongPlaces(query)
      .then((items) => {
        if (ignore) return;
        setPredictions(items);
        setIsOpen(items.length > 0);
      })
      .catch(() => {
        if (ignore) return;
        setPredictions([]);
        setError(t("addressSuggestError"));
        setIsOpen(true);
      })
      .finally(() => {
        if (!ignore) setIsLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [debouncedValue, disabled, isSearchActive, t]);

  const handleSelect = useCallback(async (prediction: GoongPlacePrediction) => {
    const sequence = ++selectionSequence.current;
    if (!resolveCoordinates) {
      const address = prediction.description;
      onChange(address);
      onSelect({
        address,
        latitude: null,
        longitude: null,
        placeId: prediction.placeId,
      });
      setIsOpen(false);
      setIsSearchActive(false);
      return;
    }

    setIsSelecting(true);
    onManualChange?.();
    setError(null);
    try {
      const detail = await getGoongPlaceDetail(prediction.placeId);
      if (sequence !== selectionSequence.current) return;
      if (!detail) throw new Error("Missing place detail.");

      const address = detail.formattedAddress || prediction.description;
      onChange(address);
      onSelect({
        address,
        latitude: detail.latitude,
        longitude: detail.longitude,
        placeId: detail.placeId || prediction.placeId,
      });
      setIsOpen(false);
      setIsSearchActive(false);
    } catch {
      if (sequence !== selectionSequence.current) return;
      setError(t("addressCoordsError"));
      setIsOpen(true);
    } finally {
      if (sequence === selectionSequence.current) setIsSelecting(false);
    }
  }, [onChange, onSelect, onManualChange, resolveCoordinates, t]);

  return (
    <div ref={rootRef} className="relative space-y-1">
      <label htmlFor={inputId} className="block text-sm font-medium text-text-secondary">{resolvedLabel}</label>
      <div className="relative">
        <MapPin className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
        <input
          id={inputId}
          value={value}
          onChange={(event) => {
            selectionSequence.current++;
            setIsSelecting(false);
            onChange(event.target.value);
            onManualChange?.();
            setIsSearchActive(true);
            setIsOpen(true);
          }}
          onClick={() => {
            setIsSearchActive(true);
            if (predictions.length > 0 || error) setIsOpen(true);
          }}
          disabled={disabled}
          placeholder={resolvedPlaceholder}
          className="address-autocomplete-input h-10 w-full rounded-lg border border-ui-border-strong px-9 text-sm outline-none transition-colors focus:border-brand-500 focus:ring-1 focus:ring-brand-500 disabled:cursor-not-allowed disabled:bg-surface-subtle"
        />
        {(isLoading || isSelecting) && (
          <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-text-muted" />
        )}
      </div>
      {isOpen && (predictions.length > 0 || error) && (
        <div className="absolute z-30 mt-1 max-h-72 w-full overflow-auto rounded-lg border border-ui-border bg-surface-card py-1 shadow-lg">
          {error ? (
            <div className="px-3 py-2 text-sm text-red-600">{error}</div>
          ) : predictions.map((prediction) => (
            <button
              key={prediction.placeId}
              type="button"
              onClick={() => void handleSelect(prediction)}
              className="flex w-full items-start gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-surface-base"
            >
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-text-muted" />
              <span>
                <span className="block font-medium text-text-primary">
                  {prediction.structuredFormatting?.mainText || prediction.description}
                </span>
                {prediction.structuredFormatting?.secondaryText && (
                  <span className="block text-xs text-text-muted">{prediction.structuredFormatting.secondaryText}</span>
                )}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

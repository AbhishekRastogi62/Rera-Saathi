/**
 * Feature: Check a Plot — Non-RERA Land & Independent House Risk Screen (Final Stitch Layout)
 *
 * Preserves 100% of Feature 5 logic (address/village/khasra input, real interactive
 * Leaflet + OpenStreetMap map, Nominatim geocoding on submit, browser GPS on tap,
 * location-denied recovery, optional site photo camera/upload, Gemini Search grounding +
 * photo analysis, risk report, interactive UP Bhulekh document checklist, PDF export,
 * and mandatory verbatim plot disclaimer) while matching Stitch Screens 6 & 6b:
 * - Skyline banner at top (`SkylineHeader variant="page"`) with overlapping `-mt-10` grid.
 * - PC (>=1200px): Left (`col-span-5`) has the Location/Khasra input card, Checklist card,
 *   and Blush disclaimer; Right (`col-span-7`) has the large 520px interactive Leaflet
 *   OpenStreetMap card + Plot Risk Report!
 *
 * Use Cases:
 * 1. On-Site Plot Visit: Tap "Use my location" + optional site photo to check colony & demolition status.
 * 2. Remote Village / Khasra Check: Enter a village or khasra area from home.
 */

import { type ChangeEvent, type FormEvent, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  AlertCircle,
  Camera,
  Check,
  CheckCircle2,
  Download,
  ExternalLink,
  Info,
  Loader2,
  LocateFixed,
  MapPin,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { APP_CONFIG } from '../config/appConfig';
import { getLanguageConfig } from '../config/languages';
import type { TranslationBundle } from '../i18n/translations';
import { requestPlotCheck } from '../services/reraApiClient';
import type { AppLanguage, PlotRiskReport } from '../types/rera';
import { logFunctionCall } from '../utils/logger';
import { geocodeIndiaAddress } from '../utils/nominatimGeocoder';
import { exportPlotReportToPdf } from '../utils/pdfExporter';
import { PaperCard, type PaperCardTone } from './PaperCard';
import { PlotLeafletMap, type PlotMapPin } from './PlotLeafletMap';
import { ScoreBadge } from './ScoreBadge';
import { SkylineHeader } from './SkylineHeader';
import { SourceLinksList } from './SourceLinksList';

interface CheckPlotScreenProps {
  language: AppLanguage;
  t: TranslationBundle;
  onReportGenerated: (report: PlotRiskReport) => void;
}

/**
 * Converts a selected site photo into a Base64 string and local preview data URL.
 *
 * @param file - Image File chosen by the user.
 * @returns Promise resolving to raw Base64 string and preview URL.
 */
function readImageAsBase64(file: File): Promise<{ base64: string; previewUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const previewUrl = String(reader.result ?? '');
      const commaIdx = previewUrl.indexOf(',');
      resolve({
        base64: commaIdx !== -1 ? previewUrl.slice(commaIdx + 1) : previewUrl,
        previewUrl,
      });
    };
    reader.onerror = () => reject(new Error('Unable to read the selected photo.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Maps a plot RiskScore to the matching Stitch PaperCard top strip tone.
 */
function scoreToTone(score: PlotRiskReport['score']): PaperCardTone {
  if (score === 'green') return 'safe';
  if (score === 'red') return 'risky';
  return 'check';
}

/**
 * Renders the final Stitch Check a Plot screen with skyline banner, overlapping input &
 * checklist cards, and large interactive Leaflet OpenStreetMap.
 *
 * @param props - Active language, translations, and recent-check persistence callback.
 * @returns Check a Plot screen element.
 */
export function CheckPlotScreen({
  language,
  t,
  onReportGenerated,
}: CheckPlotScreenProps) {
  const prefersReducedMotion = useReducedMotion();
  const uploadInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const [address, setAddress] = useState('');
  const [coordinates, setCoordinates] = useState<{ latitude: number; longitude: number } | null>(
    null
  );
  const [mapPin, setMapPin] = useState<PlotMapPin | null>(null);
  const [isLocating, setIsLocating] = useState(false);
  const [locationDenied, setLocationDenied] = useState(false);

  const [photo, setPhoto] = useState<{
    name: string;
    mimeType: string;
    base64: string;
    previewUrl: string;
  } | null>(null);

  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [report, setReport] = useState<PlotRiskReport | null>(null);
  const [checkedDocs, setCheckedDocs] = useState<Record<string, boolean>>({});

  /**
   * Requests browser GPS location ONLY when the user taps "Use my location".
   * Moves the Leaflet map smoothly to the user's live coordinates at zoom 17.
   */
  const handleUseMyLocation = () => {
    logFunctionCall('CheckPlotScreen.handleUseMyLocation', {});
    setLocationDenied(false);
    setErrorMessage(null);

    if (!navigator.geolocation) {
      setLocationDenied(true);
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const nextCoords = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        setCoordinates(nextCoords);
        setMapPin({
          latitude: nextCoords.latitude,
          longitude: nextCoords.longitude,
          zoom: APP_CONFIG.map.geolocationZoom,
          label: t.plot.locationCaptured,
        });
        setIsLocating(false);
      },
      () => {
        setIsLocating(false);
        setLocationDenied(true);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 60000,
      }
    );
  };

  /**
   * Handles optional plot/site photo upload or camera capture.
   */
  const handlePhotoChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    logFunctionCall('CheckPlotScreen.handlePhotoChange', {
      fileName: file.name,
      mimeType: file.type,
      size: file.size,
    });

    setErrorMessage(null);
    if (file.size > APP_CONFIG.uploads.maxFileSizeBytes) {
      setErrorMessage(t.agreement.fileTooLargeError);
      return;
    }

    try {
      const { base64, previewUrl } = await readImageAsBase64(file);
      setPhoto({
        name: file.name,
        mimeType: file.type || 'image/jpeg',
        base64,
        previewUrl,
      });
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : t.common.errorTitle);
    }
  };

  /**
   * Submits GPS/address and optional site photo for a grounded Plot Risk Report.
   * Geocodes via Nominatim on submit only (zoom 16) to center the Leaflet map.
   */
  const handleCheckPlot = async (event: FormEvent) => {
    event.preventDefault();
    const trimmedAddress = address.trim();
    logFunctionCall('CheckPlotScreen.handleCheckPlot', {
      hasAddress: Boolean(trimmedAddress),
      hasCoordinates: Boolean(coordinates),
      hasPhoto: Boolean(photo),
      language,
    });

    if (!trimmedAddress && !coordinates) {
      setErrorMessage(t.plot.inputRequiredError);
      return;
    }

    setErrorMessage(null);
    setIsLoading(true);
    setReport(null);
    setCheckedDocs({});

    try {
      let resolvedCoords = coordinates;

      if (trimmedAddress) {
        const geocoded = await geocodeIndiaAddress(trimmedAddress);
        if (geocoded) {
          setMapPin({
            latitude: geocoded.latitude,
            longitude: geocoded.longitude,
            zoom: APP_CONFIG.map.addressSearchZoom,
            label: trimmedAddress,
          });
          if (!resolvedCoords) {
            resolvedCoords = {
              latitude: geocoded.latitude,
              longitude: geocoded.longitude,
            };
          }
        }
      }

      const nextReport = await requestPlotCheck({
        address: trimmedAddress || undefined,
        coordinates: resolvedCoords ?? undefined,
        photoBase64: photo?.base64,
        photoMimeType: photo?.mimeType,
        language,
      });
      setReport(nextReport);
      onReportGenerated(nextReport);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : t.common.errorTitle);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Toggles completion state for a document item in the verification checklist.
   */
  const toggleChecklistItem = (id: string) => {
    logFunctionCall('CheckPlotScreen.toggleChecklistItem', { id });
    setCheckedDocs((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const disclaimerText = t.plot.disclaimer;
  const previewChecklistItems = t.plot.previewChecklist;
  const activePinLabel = report?.locationLabel || address.trim() || t.plot.pinFallback;

  return (
    <div className="w-full">
      {/* Full-Bleed Skyline Banner */}
      <SkylineHeader variant="page">
        <div className="min-w-0 max-w-2xl">
          <h1 className="saathi-wrap-anywhere font-display text-[2rem] font-bold leading-[1.12] tracking-[-0.025em] text-[#3E4A3D] desktop:text-[2.75rem] desktop:font-light">
            {t.plot.title}
          </h1>
          <p className="saathi-wrap-anywhere mt-2 text-[0.9375rem] leading-[1.55] text-[#5E5F5B] sm:text-[1rem]">
            {t.plot.subtitle}
          </p>
        </div>
      </SkylineHeader>

      {/* Main Content overlapping bottom of Skyline (-mt-10) */}
      <div className="saathi-container relative z-20 -mt-10 px-6 pb-8 desktop:px-8">
        <div className="grid grid-cols-1 gap-7 desktop:grid-cols-12 desktop:items-start">
          {/* LEFT COLUMN ON PC (col-span-5): Form, Checklist & Blush Disclaimer */}
          <div className="min-w-0 space-y-5 desktop:col-span-5">
            <section className="saathi-card p-6">
              <form onSubmit={handleCheckPlot} noValidate className="space-y-4">
                <div>
                  <label
                    htmlFor="plot-address-input"
                    className="saathi-label mb-2 block"
                  >
                    {t.plot.addressLabel}
                  </label>
                  <input
                    id="plot-address-input"
                    type="text"
                    value={address}
                    onChange={(e) => {
                      setAddress(e.target.value);
                      if (errorMessage) setErrorMessage(null);
                    }}
                    placeholder={t.plot.addressPlaceholder}
                    className="min-h-[3.125rem] w-full rounded-full bg-[#EAE7DC] px-5 text-[0.9375rem] text-[#2B2F2A] placeholder:text-[#7A7D76] focus:bg-[#F4F3EE] focus:outline-2 focus:outline-[#3E4A3D]"
                  />
                </div>

                {/* Deep Olive "Use my location" button + GPS readout */}
                <div className="space-y-2.5">
                  <motion.button
                    type="button"
                    onClick={handleUseMyLocation}
                    disabled={isLocating}
                    whileTap={
                      prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                    }
                    className="press-tactile inline-flex min-h-[3.125rem] w-full items-center justify-center gap-2 rounded-full bg-[#3E4A3D] px-5 text-[0.9375rem] font-semibold text-white shadow-[0_10px_24px_-6px_rgba(62,74,61,0.35)] hover:bg-[#333E32] disabled:opacity-60"
                  >
                    {isLocating ? (
                      <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.6} aria-hidden="true" />
                    ) : (
                      <LocateFixed className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                    )}
                    <span>{isLocating ? t.plot.locating : t.plot.useLocationButton}</span>
                  </motion.button>

                  {coordinates && (
                    <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#E9F5DA] px-4 py-2 text-[0.8125rem] font-medium text-[#293322]">
                      <span className="saathi-wrap-anywhere inline-flex min-w-0 items-center gap-1.5 tabular-nums">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#5E7A5A]" strokeWidth={1.6} aria-hidden="true" />
                        <span>
                          {t.plot.locationCaptured} ({coordinates.latitude.toFixed(4)},{' '}
                          {coordinates.longitude.toFixed(4)})
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setCoordinates(null);
                          setMapPin(null);
                        }}
                        aria-label="Clear GPS location"
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-[#3E4A3D] hover:bg-white/70"
                      >
                        <X className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>

                {locationDenied && (
                  <div
                    role="alert"
                    className="rounded-[20px] bg-[#FAF1E1] p-4 text-left text-[#422C00]"
                  >
                    <p className="font-display text-[0.9375rem] font-semibold">
                      {t.plot.locationDeniedTitle}
                    </p>
                    <p className="mt-1 text-[0.875rem] leading-[1.5] text-[#422C00]/85">
                      {t.plot.locationDeniedBody}
                    </p>
                  </div>
                )}

                {/* Optional Site Photo */}
                <div>
                  <p className="saathi-label mb-2">{t.plot.photoLabel}</p>
                  <input
                    ref={uploadInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handlePhotoChange}
                    className="hidden"
                    aria-hidden="true"
                  />
                  <input
                    ref={cameraInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handlePhotoChange}
                    className="hidden"
                    aria-hidden="true"
                  />

                  {!photo ? (
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <motion.button
                        type="button"
                        onClick={() => cameraInputRef.current?.click()}
                        whileTap={
                          prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                        }
                        className="press-tactile inline-flex min-h-[2.875rem] w-full flex-1 items-center justify-center gap-2 rounded-full bg-[#F4F3EE] px-4 py-2 text-[0.8125rem] font-medium text-[#2B2F2A] hover:bg-[#EAE7DC]"
                      >
                        <Camera className="h-4 w-4 shrink-0 text-[#3E4A3D]" strokeWidth={1.5} aria-hidden="true" />
                        <span className="saathi-wrap-anywhere">{t.plot.takePhotoButton}</span>
                      </motion.button>

                      <motion.button
                        type="button"
                        onClick={() => uploadInputRef.current?.click()}
                        whileTap={
                          prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                        }
                        className="press-tactile inline-flex min-h-[2.875rem] w-full flex-1 items-center justify-center gap-2 rounded-full bg-[#F4F3EE] px-4 py-2 text-[0.8125rem] font-medium text-[#2B2F2A] hover:bg-[#EAE7DC]"
                      >
                        <Upload className="h-4 w-4 shrink-0 text-[#3E4A3D]" strokeWidth={1.5} aria-hidden="true" />
                        <span className="saathi-wrap-anywhere">{t.plot.uploadPhotoButton}</span>
                      </motion.button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-3 rounded-[18px] bg-[#F4F3EE] p-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <img
                          src={photo.previewUrl}
                          alt={photo.name}
                          className="h-12 w-12 shrink-0 rounded-xl object-cover"
                        />
                        <p className="truncate text-[0.875rem] font-medium text-[#2B2F2A]">
                          {photo.name}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPhoto(null)}
                        aria-label={t.plot.removePhoto}
                        className="press-tactile flex h-[2.5rem] w-[2.5rem] shrink-0 items-center justify-center rounded-full text-[#5E5F5B] hover:bg-[#EAE7DC]"
                      >
                        <X className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>

                {errorMessage && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-[20px] bg-[#F9E9E7] p-4 text-[#581C1A]"
                  >
                    <AlertCircle
                      className="mt-0.5 h-5 w-5 shrink-0 text-[#B5655F]"
                      strokeWidth={1.5}
                      aria-hidden="true"
                    />
                    <p className="text-[0.875rem] leading-[1.5]">{errorMessage}</p>
                  </div>
                )}

                <motion.button
                  type="submit"
                  disabled={isLoading}
                  whileTap={
                    prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                  }
                  className="press-tactile inline-flex min-h-[3.125rem] w-full items-center justify-center gap-2 rounded-full bg-[#E9F5DA] px-6 text-[0.9375rem] font-semibold text-[#293322] hover:bg-[#dcecc7] disabled:opacity-60"
                >
                  {isLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.75} aria-hidden="true" />
                  ) : (
                    <Search className="h-4 w-4" strokeWidth={1.75} aria-hidden="true" />
                  )}
                  <span>{isLoading ? t.plot.checkingPlot : t.plot.checkPlotButton}</span>
                </motion.button>
              </form>
            </section>

            {/* Stitch Checklist Card (White card with round #E9F5DA sage check circles) */}
            <section className="saathi-card p-6">
              <h2 className="font-display text-[1.125rem] font-semibold text-[#2B2F2A]">
                {t.plot.checklistTitle}
              </h2>
              <p className="mt-1 text-[0.8125rem] leading-[1.5] text-[#5E5F5B]">
                {t.plot.checklistSubtitle}
              </p>

              {report ? (
                <ul className="mt-4 space-y-3">
                  {report.documentChecklist.map((item) => {
                    const isChecked = Boolean(checkedDocs[item.id]);
                    return (
                      <li key={item.id} className="rounded-[18px] bg-[#F4F3EE]/75 p-3.5">
                        <div className="flex items-start gap-2">
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={isChecked}
                            aria-label={item.title}
                            onClick={() => toggleChecklistItem(item.id)}
                            className="press-tactile -mt-1.5 -ml-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#3E4A3D]"
                          >
                            <span
                              className={`flex h-7 w-7 items-center justify-center rounded-full transition-colors ${
                                isChecked
                                  ? 'bg-[#3E4A3D] text-white'
                                  : 'bg-[#E9F5DA] text-[#5E7A5A]'
                              }`}
                            >
                              <Check className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                            </span>
                          </button>
                          <div className="min-w-0 flex-1">
                            <p
                              className={`text-[0.9375rem] font-semibold ${
                                isChecked ? 'text-[#7A7D76] line-through' : 'text-[#2B2F2A]'
                              }`}
                            >
                              {item.title}
                            </p>
                            <p className="mt-1 text-[0.8125rem] leading-[1.5] text-[#5E5F5B]">
                              {item.description}
                            </p>
                            <div className="mt-2 flex flex-wrap items-center gap-2 text-[0.8125rem] font-medium text-[#3E4A3D]">
                              <span>{item.whereToCheck}</span>
                              {item.portalUrl && (
                                <a
                                  href={item.portalUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 underline decoration-[#9AA68E] underline-offset-4"
                                >
                                  <span>{t.plot.openPortal}</span>
                                  <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
                                </a>
                              )}
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <ul className="mt-4 space-y-3">
                  {previewChecklistItems.map((label) => (
                    <li key={label} className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#E9F5DA] text-[#5E7A5A]"
                      >
                        <Check className="h-3.5 w-3.5" strokeWidth={2} />
                      </span>
                      <span className="text-[0.9375rem] font-medium text-[#2B2F2A]">{label}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Blush Mandatory Plot Ownership Disclaimer (Matches Stitch 6b) */}
            <div className="flex items-start gap-2.5 rounded-[24px] bg-[#EFD3CE] p-5 text-[#3D2C29]">
              <Info className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={1.6} aria-hidden="true" />
              <p className="text-[0.8125rem] font-medium leading-[1.5]">{disclaimerText}</p>
            </div>
          </div>

          {/* RIGHT COLUMN ON PC (col-span-7): Large Interactive Leaflet OpenStreetMap + Plot Risk Report */}
          <div className="min-w-0 space-y-6 desktop:col-span-7">
            <PlotLeafletMap pin={mapPin} fallbackCaption={activePinLabel} />

            <AnimatePresence mode="wait">
              {isLoading && (
                <motion.section
                  key="plot-loading"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={APP_CONFIG.motion.reducedFade}
                  aria-live="polite"
                  className="saathi-card p-6"
                >
                  <div className="flex items-center gap-3 text-[#3E4A3D]">
                    <Loader2 className="h-5 w-5 animate-spin shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <p className="font-display text-[1rem] font-semibold">{t.plot.checkingPlot}</p>
                  </div>
                  <div className="mt-5 space-y-3">
                    <div className="h-4 w-2/3 animate-pulse rounded-full bg-[#EAE7DC]" />
                    <div className="h-4 w-full animate-pulse rounded-full bg-[#F4F3EE]" />
                  </div>
                </motion.section>
              )}

              {!isLoading && report && (
                <motion.article
                  key={report.id}
                  initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
                  animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
                  transition={
                    prefersReducedMotion
                      ? APP_CONFIG.motion.reducedFade
                      : APP_CONFIG.motion.screenSpring
                  }
                  className="space-y-6"
                >
                  <div className="saathi-card p-6">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                      <p className="saathi-label">
                        {t.plot.reportTitle} ·{' '}
                        <span className="tabular-nums">
                          {new Date(report.checkedAt).toLocaleDateString(
                            getLanguageConfig(language).speechLocale
                          )}
                        </span>
                      </p>
                      <motion.button
                        type="button"
                        onClick={() => exportPlotReportToPdf(report)}
                        whileTap={
                          prefersReducedMotion ? undefined : { scale: APP_CONFIG.motion.tapScale }
                        }
                        className="press-tactile inline-flex min-h-[2.75rem] items-center gap-2 rounded-full bg-[#3E4A3D] px-4 py-2 text-[0.8125rem] font-semibold text-white hover:bg-[#333E32] whitespace-nowrap shrink-0"
                      >
                        <Download className="h-4 w-4" strokeWidth={1.6} aria-hidden="true" />
                        <span>{t.plot.downloadPdf}</span>
                      </motion.button>
                    </div>

                    <ScoreBadge
                      score={report.score}
                      title={report.locationLabel}
                      headline={report.scoreHeadline}
                      t={t}
                    />

                    <p className="mt-5 text-[1rem] leading-[1.6] text-[#2B2F2A]">{report.summary}</p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <PaperCard tone={scoreToTone(report.score)}>
                      <div className="flex items-center gap-2 text-[#3E4A3D]">
                        <MapPin className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
                        <h3 className="saathi-label">{t.plot.colonyStatusLabel}</h3>
                      </div>
                      <p className="mt-2.5 text-[0.9375rem] leading-[1.55] text-[#2B2F2A]">
                        {report.unauthorisedColonyStatus}
                      </p>
                    </PaperCard>

                    <PaperCard tone="sage">
                      <h3 className="saathi-label">{t.plot.masterPlanLabel}</h3>
                      <p className="mt-2.5 text-[0.9375rem] leading-[1.55] text-[#2B2F2A]">
                        {report.masterPlanLandUse}
                      </p>
                    </PaperCard>
                  </div>

                  <PaperCard tone={report.demolitionOrSealingNews.length > 0 ? 'risky' : 'safe'}>
                    <h3 className="font-display text-[1.125rem] font-semibold text-[#2B2F2A]">
                      {t.plot.demolitionNewsLabel}
                    </h3>
                    {report.demolitionOrSealingNews.length > 0 ? (
                      <ul className="mt-3 space-y-2 text-[0.9375rem] leading-[1.55] text-[#5E5F5B]">
                        {report.demolitionOrSealingNews.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <span
                              className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#B5655F]"
                              aria-hidden="true"
                            />
                            <span className="saathi-wrap-anywhere">{item}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-2 text-[0.9375rem] text-[#5E5F5B]">
                        {t.plot.noDemolitionNews}
                      </p>
                    )}
                  </PaperCard>

                  {report.photoObservations && (
                    <PaperCard tone="sage">
                      <h3 className="font-display text-[1rem] font-semibold text-[#2B2F2A]">
                        {t.plot.photoNotesLabel}
                      </h3>
                      <p className="mt-2 text-[0.9375rem] leading-[1.55] text-[#5E5F5B]">
                        {report.photoObservations}
                      </p>
                    </PaperCard>
                  )}

                  {report.reasons.length > 0 && (
                    <PaperCard tone={scoreToTone(report.score)}>
                      <h3 className="font-display text-[1.0625rem] font-semibold text-[#2B2F2A]">
                        {t.plot.reasonsLabel}
                      </h3>
                      <ul className="mt-3 space-y-2 text-[0.9375rem] leading-[1.55] text-[#5E5F5B]">
                        {report.reasons.map((reason, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <span
                              className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#5E7A5A]"
                              aria-hidden="true"
                            />
                            <span className="saathi-wrap-anywhere">{reason}</span>
                          </li>
                        ))}
                      </ul>
                    </PaperCard>
                  )}

                  <div className="saathi-card p-6">
                    <SourceLinksList sources={report.sources} heading={t.plot.sourcesLabel} />
                  </div>
                </motion.article>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </div>
  );
}

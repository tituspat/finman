"use client";

import React, { useState, useRef, useEffect, useMemo, useCallback, useId } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, Check, Search, X } from "lucide-react";

export interface SelectOption {
  value: string;
  label: string;
  subtitle?: string;
  badge?: string;
  dotColor?: string;
  disabled?: boolean;
}

export interface CustomSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  accent?: "emerald" | "blue" | "rose" | "purple" | "amber";
  size?: "sm" | "md";
  searchable?: boolean;
  searchPlaceholder?: string;
  className?: string;
  disabled?: boolean;
  ariaLabel?: string;
}

const ACCENT_STYLES: Record<
  NonNullable<CustomSelectProps["accent"]>,
  {
    openBorder: string;
    ring: string;
    activeRow: string;
    activeText: string;
    checkBg: string;
    chevronActive: string;
  }
> = {
  emerald: {
    openBorder: "border-emerald-500/70",
    ring: "ring-2 ring-emerald-500/20",
    activeRow: "bg-emerald-500/12 border-emerald-500/25",
    activeText: "text-emerald-300",
    checkBg: "bg-emerald-500 text-black",
    chevronActive: "bg-emerald-500/20 text-emerald-400",
  },
  blue: {
    openBorder: "border-blue-500/70",
    ring: "ring-2 ring-blue-500/20",
    activeRow: "bg-blue-500/12 border-blue-500/25",
    activeText: "text-blue-300",
    checkBg: "bg-blue-500 text-white",
    chevronActive: "bg-blue-500/20 text-blue-400",
  },
  rose: {
    openBorder: "border-rose-500/70",
    ring: "ring-2 ring-rose-500/20",
    activeRow: "bg-rose-500/12 border-rose-500/25",
    activeText: "text-rose-300",
    checkBg: "bg-rose-500 text-white",
    chevronActive: "bg-rose-500/20 text-rose-400",
  },
  purple: {
    openBorder: "border-purple-500/70",
    ring: "ring-2 ring-purple-500/20",
    activeRow: "bg-purple-500/12 border-purple-500/25",
    activeText: "text-purple-300",
    checkBg: "bg-purple-500 text-white",
    chevronActive: "bg-purple-500/20 text-purple-400",
  },
  amber: {
    openBorder: "border-amber-500/70",
    ring: "ring-2 ring-amber-500/20",
    activeRow: "bg-amber-500/12 border-amber-500/25",
    activeText: "text-amber-300",
    checkBg: "bg-amber-500 text-black",
    chevronActive: "bg-amber-500/20 text-amber-400",
  },
};

export default function CustomSelect({
  value,
  onChange,
  options,
  placeholder = "Pilih opsi...",
  accent = "emerald",
  size = "md",
  searchable,
  searchPlaceholder = "Cari...",
  className = "",
  disabled = false,
  ariaLabel,
}: CustomSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [highlightedIdx, setHighlightedIdx] = useState<number>(0);
  const [mounted, setMounted] = useState(false);
  const [menuStyle, setMenuStyle] = useState<React.CSSProperties>({});

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listboxId = useId();

  const accentStyle = ACCENT_STYLES[accent];
  const isSearchable = searchable !== undefined ? searchable : options.length > 7;

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === value) || null,
    [options, value]
  );

  const filteredOptions = useMemo(() => {
    if (!search.trim()) return options;
    const q = search.trim().toLowerCase();
    return options.filter(
      (o) =>
        o.label.toLowerCase().includes(q) ||
        (o.subtitle && o.subtitle.toLowerCase().includes(q)) ||
        (o.badge && o.badge.toLowerCase().includes(q))
    );
  }, [options, search]);

  useEffect(() => {
    setMounted(true);
  }, []);

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;
    const estimatedHeight = Math.min(280, filteredOptions.length * 44 + (isSearchable ? 56 : 16));
    const spaceBelow = viewportHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 12;
    const openUpward = spaceBelow < estimatedHeight && spaceAbove > spaceBelow;

    const minWidth = Math.max(rect.width, 176);
    const maxWidth = Math.min(viewportWidth - 24, Math.max(minWidth, 320));
    let left = rect.left;
    if (left + minWidth > viewportWidth - 12) {
      left = Math.max(12, viewportWidth - minWidth - 12);
    }

    const style: React.CSSProperties = {
      position: "fixed",
      left: `${left}px`,
      width: `${Math.min(maxWidth, Math.max(rect.width, minWidth))}px`,
      zIndex: 9999,
    };

    if (openUpward) {
      style.bottom = `${viewportHeight - rect.top + 6}px`;
    } else {
      style.top = `${rect.bottom + 6}px`;
    }

    setMenuStyle(style);
  }, [filteredOptions.length, isSearchable]);

  useEffect(() => {
    if (!isOpen) return;

    updatePosition();
    const selectedIdx = filteredOptions.findIndex((o) => o.value === value);
    setHighlightedIdx(selectedIdx >= 0 ? selectedIdx : 0);

    if (isSearchable) {
      setTimeout(() => searchInputRef.current?.focus(), 20);
    }

    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        setIsOpen(false);
        setSearch("");
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
        setSearch("");
        triggerRef.current?.focus();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setHighlightedIdx((prev) =>
          filteredOptions.length > 0 ? (prev + 1) % filteredOptions.length : 0
        );
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setHighlightedIdx((prev) =>
          filteredOptions.length > 0
            ? (prev - 1 + filteredOptions.length) % filteredOptions.length
            : 0
        );
      } else if (e.key === "Enter" && document.activeElement !== triggerRef.current) {
        const activeOpt = filteredOptions[highlightedIdx];
        if (activeOpt && !activeOpt.disabled) {
          e.preventDefault();
          onChange(activeOpt.value);
          setIsOpen(false);
          setSearch("");
        }
      }
    };

    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, updatePosition, filteredOptions, highlightedIdx, value, onChange, isSearchable]);

  const handleSelect = (opt: SelectOption) => {
    if (opt.disabled) return;
    onChange(opt.value);
    setIsOpen(false);
    setSearch("");
  };

  const toggleOpen = () => {
    if (disabled) return;
    setIsOpen((prev) => {
      if (prev) setSearch("");
      return !prev;
    });
  };

  const sizeClasses =
    size === "sm"
      ? "px-2.5 py-2 text-[11px] rounded-xl gap-1.5"
      : "px-3.5 py-2.5 text-xs rounded-2xl gap-2";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-label={ariaLabel}
        onClick={toggleOpen}
        className={`w-full flex items-center justify-between text-left bg-gradient-to-b from-zinc-900 to-zinc-950/95 border transition-all duration-150 shadow-inner ${sizeClasses} ${
          isOpen
            ? `${accentStyle.openBorder} ${accentStyle.ring}`
            : "border-zinc-800 hover:border-zinc-700"
        } ${disabled ? "opacity-50 cursor-not-allowed" : "cursor-pointer"} ${className}`}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {selectedOption?.dotColor && (
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0 ring-2 ring-white/10"
              style={{ backgroundColor: selectedOption.dotColor }}
            />
          )}
          <div className="min-w-0 flex-1">
            <span
              className={`block truncate font-semibold ${
                selectedOption ? "text-zinc-100" : "text-zinc-500 font-normal"
              }`}
            >
              {selectedOption ? selectedOption.label : placeholder}
            </span>
            {size === "md" && selectedOption?.subtitle && (
              <span className="block truncate text-[10px] text-zinc-400 font-normal leading-tight mt-0.5 tabular-nums">
                {selectedOption.subtitle}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {selectedOption?.badge && (
            <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-zinc-800/90 text-zinc-300 border border-zinc-700/60">
              {selectedOption.badge}
            </span>
          )}
          <span
            className={`w-5 h-5 rounded-lg flex items-center justify-center transition-all duration-200 ${
              isOpen ? accentStyle.chevronActive : "bg-zinc-800/70 text-zinc-400"
            }`}
          >
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-200 ${
                isOpen ? "rotate-180" : ""
              }`}
            />
          </span>
        </div>
      </button>

      {mounted &&
        isOpen &&
        createPortal(
          <div
            ref={menuRef}
            id={listboxId}
            role="listbox"
            style={menuStyle}
            className="animate-dropdown-in bg-zinc-900/95 backdrop-blur-xl border border-zinc-700/80 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.8)] overflow-hidden"
          >
            {isSearchable && (
              <div className="p-2 border-b border-zinc-800/80 bg-zinc-950/60">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setHighlightedIdx(0);
                    }}
                    placeholder={searchPlaceholder}
                    className="w-full bg-zinc-900 border border-zinc-800 rounded-xl pl-8 pr-7 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-zinc-600"
                  />
                  {search && (
                    <button
                      type="button"
                      onClick={() => setSearch("")}
                      aria-label="Hapus pencarian"
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="max-h-60 overflow-y-auto dropdown-scroll p-1.5 space-y-0.5">
              {filteredOptions.length === 0 ? (
                <div className="py-5 px-3 text-center text-[11px] text-zinc-500">
                  Tidak ada pilihan yang cocok
                </div>
              ) : (
                filteredOptions.map((opt, idx) => {
                  const isSelected = opt.value === value;
                  const isHighlighted = idx === highlightedIdx;
                  return (
                    <button
                      key={`${opt.value}-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      onMouseEnter={() => setHighlightedIdx(idx)}
                      onClick={() => handleSelect(opt)}
                      className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-xl border text-left transition-all duration-100 ${
                        isSelected
                          ? `${accentStyle.activeRow} ${accentStyle.activeText}`
                          : isHighlighted
                          ? "bg-zinc-800/80 border-zinc-700/50 text-white"
                          : "bg-transparent border-transparent text-zinc-300 hover:bg-zinc-800/60"
                      } ${opt.disabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        {opt.dotColor && (
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0 ring-2 ring-white/10"
                            style={{ backgroundColor: opt.dotColor }}
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold truncate">{opt.label}</p>
                          {opt.subtitle && (
                            <p className="text-[10px] text-zinc-400 truncate mt-0.5 tabular-nums">
                              {opt.subtitle}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {opt.badge && (
                          <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md bg-zinc-950/70 text-zinc-400 border border-zinc-800">
                            {opt.badge}
                          </span>
                        )}
                        {isSelected && (
                          <span
                            className={`w-4 h-4 rounded-full flex items-center justify-center ${accentStyle.checkBg}`}
                          >
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}

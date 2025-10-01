"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type TitleItem = { id: string; name: string };
type ExperienceRange = "0-2" | "3-5" | "6-10" | "10+";
type SelectedTitle = { id: string; name: string; experience?: ExperienceRange };

function useDebouncedValue<T>(value: T, delayMs = 350) {
    const [debounced, setDebounced] = useState(value);
    useEffect(() => {
        const t = setTimeout(() => setDebounced(value), delayMs);
        return () => clearTimeout(t);
    }, [value, delayMs]);
    return debounced;
}

export interface TitleSelectorProps {
    token?: string;
    minChars?: number;
    limit?: number;
    page?: number;
    placeholder?: string;
    value?: SelectedTitle | null;
    onChange?: (title: SelectedTitle | null) => void;
    title?: string;
    showExperience?: boolean;
    className?: string;
    label?: string;
    variant?: string
}

const API_BASE = "https://emsiservices.com/titles/versions/latest/titles";

export default function TitleSelector({
    minChars = 2,
    limit = 20,
    page = 1,
    placeholder = "Search job titles (e.g. Solution Architect)",
    value,
    onChange,
    title,
    label = "",
    className,
    showExperience = true,
    variant = "card",
}: TitleSelectorProps) {
    const [query, setQuery] = useState("");
    const [open, setOpen] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [suggestions, setSuggestions] = useState<TitleItem[]>([]);
    const [selected, setSelected] = useState<SelectedTitle | null>(null);
    const inputRef = useRef<HTMLInputElement | null>(null);
    const abortRef = useRef<AbortController | null>(null);
    const lastQueryRef = useRef<string | null>(null);

    const token = "eyJhbGciOiJSUzI1NiIsImtpZCI6IjNDNjZCRjIzMjBGNkY4RDQ2QzJERDhCMjI0MEVGMTFENTZEQkY3MUYiLCJ0eXAiOiJKV1QiLCJ4NXQiOiJQR2FfSXlEMi1OUnNMZGl5SkE3eEhWYmI5eDgifQ.eyJuYmYiOjE3NTkxMzg4NTEsImV4cCI6MTc1OTE0MjQ1MSwiaXNzIjoiaHR0cHM6Ly9hdXRoLmVtc2ljbG91ZC5jb20iLCJhdWQiOlsiZW1zaV9vcGVuIiwiaHR0cHM6Ly9hdXRoLmVtc2ljbG91ZC5jb20vcmVzb3VyY2VzIl0sImNsaWVudF9pZCI6ImNlZXRveGR5YWxmOGZxNzUiLCJuYW1lIjoiUmFtZXNoIERlc2giLCJjb21wYW55IjoiRGVzaCIsImVtYWlsIjoicmFtZXNod2FyYW0xMkB5b3BtYWlsLmNvbSIsImlhdCI6MTc1OTEzODg1MSwic2NvcGUiOlsiZW1zaV9vcGVuIl19.ArUYsnhbaeaBtRonUxkR6-jtnxrPn1wkADdo_j79Xz5TJZ5SrYRlG7gxUNEqDwT8VEPQBhwvX0HagYRXXDTXkOgCoC82ljFFYrzhn07g13mCUYp_Sx-oCfOsDcHjOIZitfCUQRMe9AIA_f9-BSVXoTS94-G-wT3EwEf5AJo4t02f-BmVSNCQvJT53GpI88Qj_zHebWmh0Gg_apaK4V11gWzgEFLKoN9kuysTLN7h9qwrT5sJSm8bItt7ilguKeqBJCE98KBNM9QSkFbnJuKyMPPIiy924qFKvt4-rXCLVnnMQr3gMJl9e84zRlFgJO4gf6u9oyhoB-_qQbc0GizRYA"

    const authHeader = useMemo(() => {
        if (!token) return "";
        return token.toLowerCase().startsWith("bearer ") ? token : `Bearer ${token}`;
    }, [token]);

    const debouncedQuery = useDebouncedValue(query.trim(), 350);
    const controlledSelected = value ?? selected;
    const isPrefilled = !!title;

    const fetchTitles = useCallback(
        async (search: string) => {
            if (lastQueryRef.current === search) return;
            lastQueryRef.current = search;

            if (abortRef.current) abortRef.current.abort();
            const controller = new AbortController();
            abortRef.current = controller;

            const url = new URL(API_BASE);
            url.searchParams.set("q", search);
            url.searchParams.set("limit", String(limit));
            url.searchParams.set("page", String(page));

            setIsLoading(true);
            setError(null);
            try {
                const res = await fetch(url.toString(), {
                    method: "GET",
                    headers: {
                        Accept: "application/json",
                        ...(authHeader ? { Authorization: authHeader } : {}),
                    },
                    signal: controller.signal,
                });
                if (!res.ok) {
                    const text = await res.text();
                    throw new Error(`Request failed (${res.status}): ${text || res.statusText}`);
                }
                const json = await res.json();
                const items: TitleItem[] = Array.isArray(json?.data)
                    ? json.data
                        .map((d: any) => ({
                            id: d?.id != null ? String(d.id) : undefined,
                            name: d?.name != null ? String(d.name) : undefined,
                        }))
                        .filter((x: any) => x.id && x.name)
                    : [];

                setSuggestions(items);
                setOpen(true);
            } catch (e: any) {
                if (e?.name === "AbortError") return;
                setError(e?.message || "Something went wrong");
                setSuggestions([]);
                setOpen(true);
            } finally {
                setIsLoading(false);
            }
        },
        [authHeader, limit, page],
    );

    useEffect(() => {
        // If a prefilled title exists, skip searching entirely.
        if (isPrefilled) {
            setSuggestions([]);
            setOpen(false);
            setIsLoading(false);
            setError(null);
            return;
        }

        if (debouncedQuery.length < minChars) {
            setSuggestions([]);
            setOpen(false);
            setIsLoading(false);
            setError(null);
            return;
        }
        fetchTitles(debouncedQuery);
    }, [debouncedQuery, minChars, fetchTitles, isPrefilled]);

    const selectTitle = useCallback(
        (item: TitleItem) => {
            const newSelected = { ...item };
            setSelected(newSelected);
            onChange?.(newSelected);
            setQuery("");
            setSuggestions([]);
            setOpen(false);
        },
        [onChange],
    );

    const removeTitle = useCallback(() => {

        setSelected(null);
        onChange?.(null);
        requestAnimationFrame(() => inputRef.current?.focus());
    }, [onChange]);

    const setExperience = useCallback(
        (experience: ExperienceRange) => {
            const base = (controlledSelected ?? (isPrefilled && title ? { id: "prefilled", name: title } : null)) as SelectedTitle | null;
            if (base) {
                const updated = { ...base, experience };
                setSelected(updated);
                onChange?.(updated);
            }
        },
        [selected, onChange, title],
    );

    return (
        <div className={`w-full mt-5`}>
            {!isPrefilled && !controlledSelected ? (
                <div className="relative w-full max-w-[720px]">
                    <input
                        ref={inputRef}
                        value={query}
                        onChange={(e) => {
                            setQuery(e.target.value);
                            setOpen(true);
                        }}
                        placeholder={placeholder}
                        className="w-full rounded-2xl border border-gray-300 px-4 py-2 outline-none focus:ring-2 focus:ring-[#e44126]"
                    />

                    {open && (
                        <div className="absolute z-20 mt-1 w-full rounded-xl border border-gray-200 bg-white shadow-lg">
                            {isLoading ? (
                                <div className="p-3 text-sm text-gray-500">Searching…</div>
                            ) : error ? (
                                <div className="p-3 text-sm text-red-600">{error}</div>
                            ) : suggestions.length === 0 && debouncedQuery.length >= minChars ? (
                                <div className="p-3 text-sm text-gray-500">No results</div>
                            ) : (
                                <ul role="listbox" className="max-h-72 overflow-auto py-1">
                                    {suggestions.map((item) => (
                                        <li
                                            key={item.id}
                                            role="option"
                                            aria-selected={false}
                                            className="cursor-pointer px-4 py-2 hover:bg-[#e44126]/10"
                                            onMouseDown={(e) => e.preventDefault()}
                                            onClick={() => selectTitle(item)}
                                            title={item.name}
                                        >
                                            {item.name}
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </div>
                    )}
                </div>
            ) : (
                <>
                    {variant === "plain" ? (
                        <div className="w-full max-w-[720px] rounded-lg border border-gray-200 bg-white p-4">
                            {label && (
                                <div className="text-sm font-medium text-gray-700 mb-1">{label}</div>
                            )}
                            <div className="flex items-center justify-between">
                                <div className="text-base font-semibold text-gray-900 truncate"
                                    title={isPrefilled ? title! : (controlledSelected?.name ?? "")}>
                                    {isPrefilled ? title : (controlledSelected?.name ?? "")}
                                </div>
                                <button
                                    type="button"
                                    className="ml-3 rounded border px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
                                    onClick={removeTitle}
                                    title="Remove title"
                                >
                                    Remove
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="flex gap-2">
                            <div className="w-full max-w-2xl rounded-lg bg-gradient-to-br from-white to-[#e44126]/6 border border-[#e44126]/20 shadow-md p-4">
                                <div className="flex items-center justify-between mb-3">
                                    <div className="flex-1 min-w-0">
                                        <h3
                                            className="text-lg font-bold text-[#e44126] mb-0.5 truncate leading-tight"
                                            title={isPrefilled ? title! : (controlledSelected?.name ?? "")}
                                        >
                                            {isPrefilled ? title : (controlledSelected?.name ?? "")}
                                        </h3>
                                        <p className="text-xs text-[#e44126]/70 font-medium leading-snug">Selected Job Title</p>
                                    </div>
                                    <div className="ml-3 shrink-0">
                                        <button
                                            type="button"
                                            className="rounded-md border border-[#e44126]/30 px-3 py-1.5 text-xs font-medium text-[#e44126] hover:bg-[#e44126]/10 hover:border-[#e44126]/50 transition-all duration-200 shadow-sm"
                                            onClick={removeTitle}
                                            title="Remove title"
                                        >
                                            Remove
                                        </button>
                                    </div>
                                </div>

                                <div className="max-w-lg">
                                    {showExperience && (
                                        <>
                                            <label htmlFor="industry" className="block mb-0.5 text-xs font-medium text-gray-700">
                                                Total year of experience
                                            </label>
                                            <input
                                                id="industry"
                                                type="number"
                                                placeholder="Enter your total year of exp"
                                                className="block rounded-lg border border-gray-300 p-2 focus:outline-none focus:ring-2 focus:ring-red-200 mt-2 text-sm"
                                            />
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>

                    )}
                </>
            )}
        </div>
    );
}
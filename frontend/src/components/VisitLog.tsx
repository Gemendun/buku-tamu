'use client';
import React, { useState, useEffect, useRef, useCallback, Fragment } from 'react';
import axios from 'axios';
import Webcam from 'react-webcam';


const API_BASE = 'http://localhost:8000/api/v1';
const fmt = (dateStr) => { if (!dateStr) return ''; try { const d = new Date(dateStr); return d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB'; } catch { return dateStr; } };

const jsxDEV = (type, props, key, isStatic, source, self) => {
    if (!type) type = Fragment;
    if (props && props.children !== undefined) {
        const { children, ...rest } = props;
        if (Array.isArray(children)) {
            return React.createElement(type, { key, ...rest }, ...children);
        }
        return React.createElement(type, { key, ...rest }, children);
    }
    return React.createElement(type, { key, ...props });
};

const _s = () => { };
const _s1 = () => { };
const _s2 = () => { };
const _s3 = () => { };
const ReactModule = { useEffect, useState, useRef, useCallback, Fragment };


function VisitLog() {
    _s2();
    const [entries, setEntries] = (0, ReactModule["useState"])([]);
    const [total, setTotal] = (0, ReactModule["useState"])(0);
    const [loading, setLoading] = (0, ReactModule["useState"])(false);
    const fetchLog = (0, ReactModule["useCallback"])({
        "VisitLog.useCallback[fetchLog]": async (silent = false) => {
            if (!silent) setLoading(true);
            try {
                const res = await axios.get(`${API_BASE}/log?limit=10`);
                setEntries(res.data.data || []);
                setTotal(res.data.total || 0);
            } catch {
                setEntries([]);
                setTotal(0);
            } finally {
                if (!silent) setLoading(false);
            }
        }
    }["VisitLog.useCallback[fetchLog]"], []);
    (0, ReactModule["useEffect"])({
        "VisitLog.useEffect": () => {
            fetchLog();
            const intervalId = setInterval({
                "VisitLog.useEffect.intervalId": () => fetchLog(true)
            }["VisitLog.useEffect.intervalId"], 3000);
            return ({
                "VisitLog.useEffect": () => clearInterval(intervalId)
            })["VisitLog.useEffect"];
        }
    }["VisitLog.useEffect"], [fetchLog]);
    return jsxDEV("div", {
        className: "panel-strong anim-a5",
        style: {
            padding: 20,
            marginTop: 0
        },
        children: [
            jsxDEV("div", {
                style: {
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: 14
                },
                children: [
                    jsxDEV("div", {
                        className: "section-label",
                        style: {
                            display: 'flex',
                            alignItems: 'center',
                            gap: 12
                        },
                        children: [
                            jsxDEV("div", {
                                style: {
                                    width: 4,
                                    height: 18,
                                    background: '#38BDF8',
                                    borderRadius: 2
                                }
                            }, void 0, false, {
                                fileName: "[project]/src/app/page.tsx",
                                lineNumber: 989,
                                columnNumber: 11
                            }, this),
                            jsxDEV("span", {
                                style: {
                                    color: '#FFFFFF',
                                    fontWeight: 800,
                                    letterSpacing: '0.05em',
                                    textTransform: 'uppercase'
                                },
                                children: "LOG KUNJUNGAN HARI INI"
                            }, void 0, false, {
                                fileName: "[project]/src/app/page.tsx",
                                lineNumber: 990,
                                columnNumber: 11
                            }, this),
                            jsxDEV("span", {
                                style: {
                                    fontSize: 11,
                                    background: 'rgba(255, 255, 255, 0.1)',
                                    color: '#FFFFFF',
                                    padding: '2px 10px',
                                    borderRadius: 99,
                                    fontWeight: 700,
                                    letterSpacing: 0.5,
                                    border: '1px solid rgba(255, 255, 255, 0.2)',
                                    marginLeft: 'auto'
                                },
                                children: [
                                    "Total Pengunjung: ",
                                    total
                                ]
                            }, void 0, true, {
                                fileName: "[project]/src/app/page.tsx",
                                lineNumber: 991,
                                columnNumber: 11
                            }, this)
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/app/page.tsx",
                        lineNumber: 988,
                        columnNumber: 9
                    }, this),
                    jsxDEV("div", {
                        style: {
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6
                        },
                        children: [
                            jsxDEV("span", {
                                style: {
                                    width: 6,
                                    height: 6,
                                    borderRadius: '50%',
                                    background: '#22C55E',
                                    animation: 'pulse 2s infinite',
                                    display: 'inline-block'
                                }
                            }, void 0, false, {
                                fileName: "[project]/src/app/page.tsx",
                                lineNumber: 996,
                                columnNumber: 11
                            }, this),
                            jsxDEV("span", {
                                style: {
                                    fontSize: 10,
                                    color: 'var(--text-2)',
                                    fontFamily: 'monospace'
                                },
                                children: "LIVE UPDATE"
                            }, void 0, false, {
                                fileName: "[project]/src/app/page.tsx",
                                lineNumber: 997,
                                columnNumber: 11
                            }, this)
                        ]
                    }, void 0, true, {
                        fileName: "[project]/src/app/page.tsx",
                        lineNumber: 995,
                        columnNumber: 9
                    }, this)
                ]
            }, void 0, true, {
                fileName: "[project]/src/app/page.tsx",
                lineNumber: 987,
                columnNumber: 7
            }, this),
            entries.length === 0 ? jsxDEV("div", {
                style: {
                    textAlign: 'center',
                    padding: '28px 0',
                    color: 'var(--text-3)',
                    fontSize: 13
                },
                children: "Belum ada kunjungan tercatat hari ini."
            }, void 0, false, {
                fileName: "[project]/src/app/page.tsx",
                lineNumber: 1003,
                columnNumber: 9
            }, this) : jsxDEV("div", {
                style: {
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                    maxHeight: 320,
                    overflowY: 'auto',
                    paddingRight: 4
                },
                children: entries.map((e) => jsxDEV("div", {
                    className: "log-row",
                    style: {
                        position: 'relative',
                        overflow: 'hidden',
                        flexShrink: 0
                    },
                    children: [
                        jsxDEV("div", {
                            style: {
                                width: 46,
                                height: 46,
                                borderRadius: 12,
                                flexShrink: 0,
                                background: 'linear-gradient(135deg, rgba(15,23,42,0.8), rgba(15,23,42,0.4))',
                                border: '1px solid rgba(255,255,255,0.08)',
                                boxShadow: 'inset 0 0 12px rgba(255,255,255,0.05), 0 4px 12px rgba(0,0,0,0.3)',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontSize: 20
                            },
                            children: e.metode === 'manual' ? '📝' : '👤'
                        }, void 0, false, {
                            fileName: "[project]/src/app/page.tsx",
                            lineNumber: 1018,
                            columnNumber: 15
                        }, this),
                        jsxDEV("div", {
                            style: {
                                flex: 1,
                                minWidth: 0
                            },
                            children: [
                                jsxDEV("div", {
                                    style: {
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'space-between',
                                        marginBottom: 6
                                    },
                                    children: [
                                        jsxDEV("p", {
                                            style: {
                                                fontWeight: 800,
                                                fontSize: 14,
                                                color: 'var(--text-0)',
                                                letterSpacing: '0.02em',
                                                whiteSpace: 'nowrap',
                                                overflow: 'hidden',
                                                textOverflow: 'ellipsis'
                                            },
                                            children: e.nama
                                        }, void 0, false, {
                                            fileName: "[project]/src/app/page.tsx",
                                            lineNumber: 1031,
                                            columnNumber: 19
                                        }, this),
                                        jsxDEV("span", {
                                            style: {
                                                fontSize: 10,
                                                flexShrink: 0,
                                                padding: '4px 10px',
                                                borderRadius: 99,
                                                fontFamily: 'monospace',
                                                fontWeight: 700,
                                                letterSpacing: '0.05em',
                                                background: e.metode === 'manual' || e.akurasi === 'Manual' ? 'rgba(255, 255, 255, 0.05)' : 'rgba(16, 185, 129, 0.15)',
                                                color: e.metode === 'manual' || e.akurasi === 'Manual' ? 'var(--text-2)' : '#4ADE80',
                                                border: e.metode === 'manual' || e.akurasi === 'Manual' ? '1px solid rgba(255,255,255,0.1)' : '1px solid rgba(16, 185, 129, 0.3)',
                                                boxShadow: e.metode === 'manual' || e.akurasi === 'Manual' ? 'none' : '0 0 10px rgba(16,185,129,0.1)'
                                            },
                                            children: e.metode === 'manual' || e.akurasi === 'Manual' ? 'PENGUNJUNG' : 'MEMBER'
                                        }, void 0, false, {
                                            fileName: "[project]/src/app/page.tsx",
                                            lineNumber: 1034,
                                            columnNumber: 19
                                        }, this)
                                    ]
                                }, void 0, true, {
                                    fileName: "[project]/src/app/page.tsx",
                                    lineNumber: 1030,
                                    columnNumber: 17
                                }, this),
                                jsxDEV("p", {
                                    style: {
                                        fontSize: 12,
                                        color: 'rgba(255,255,255,0.7)',
                                        fontWeight: 500,
                                        overflow: 'hidden',
                                        textOverflow: 'ellipsis',
                                        whiteSpace: 'nowrap'
                                    },
                                    children: e.keperluan || 'Kunjungan Umum'
                                }, void 0, false, {
                                    fileName: "[project]/src/app/page.tsx",
                                    lineNumber: 1048,
                                    columnNumber: 17
                                }, this),
                                jsxDEV("div", {
                                    style: {
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 16,
                                        marginTop: 8
                                    },
                                    children: [
                                        e.instansi_asal && jsxDEV("div", {
                                            style: {
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 6
                                            },
                                            children: [
                                                jsxDEV("span", {
                                                    style: {
                                                        fontSize: 12,
                                                        opacity: 0.6
                                                    },
                                                    children: "🏢"
                                                }, void 0, false, {
                                                    fileName: "[project]/src/app/page.tsx",
                                                    lineNumber: 1056,
                                                    columnNumber: 23
                                                }, this),
                                                jsxDEV("span", {
                                                    style: {
                                                        fontSize: 11,
                                                        color: 'var(--text-2)',
                                                        overflow: 'hidden',
                                                        textOverflow: 'ellipsis',
                                                        whiteSpace: 'nowrap',
                                                        maxWidth: 140
                                                    },
                                                    children: e.instansi_asal
                                                }, void 0, false, {
                                                    fileName: "[project]/src/app/page.tsx",
                                                    lineNumber: 1057,
                                                    columnNumber: 23
                                                }, this)
                                            ]
                                        }, void 0, true, {
                                            fileName: "[project]/src/app/page.tsx",
                                            lineNumber: 1055,
                                            columnNumber: 21
                                        }, this),
                                        jsxDEV("div", {
                                            style: {
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 6
                                            },
                                            children: [
                                                jsxDEV("span", {
                                                    style: {
                                                        fontSize: 12,
                                                        opacity: 0.6
                                                    },
                                                    children: "🕒"
                                                }, void 0, false, {
                                                    fileName: "[project]/src/app/page.tsx",
                                                    lineNumber: 1063,
                                                    columnNumber: 21
                                                }, this),
                                                jsxDEV("span", {
                                                    style: {
                                                        fontSize: 11,
                                                        fontFamily: 'monospace',
                                                        color: 'var(--text-3)',
                                                        fontWeight: 600
                                                    },
                                                    children: fmt(e.waktu_masuk)
                                                }, void 0, false, {
                                                    fileName: "[project]/src/app/page.tsx",
                                                    lineNumber: 1064,
                                                    columnNumber: 21
                                                }, this)
                                            ]
                                        }, void 0, true, {
                                            fileName: "[project]/src/app/page.tsx",
                                            lineNumber: 1062,
                                            columnNumber: 19
                                        }, this)
                                    ]
                                }, void 0, true, {
                                    fileName: "[project]/src/app/page.tsx",
                                    lineNumber: 1053,
                                    columnNumber: 17
                                }, this)
                            ]
                        }, void 0, true, {
                            fileName: "[project]/src/app/page.tsx",
                            lineNumber: 1029,
                            columnNumber: 15
                        }, this)
                    ]
                }, e.id, true, {
                    fileName: "[project]/src/app/page.tsx",
                    lineNumber: 1009,
                    columnNumber: 13
                }, this))
            }, void 0, false, {
                fileName: "[project]/src/app/page.tsx",
                lineNumber: 1007,
                columnNumber: 9
            }, this)
        ]
    }, void 0, true, {
        fileName: "[project]/src/app/page.tsx",
        lineNumber: 985,
        columnNumber: 5
    }, this);
}



export default VisitLog;




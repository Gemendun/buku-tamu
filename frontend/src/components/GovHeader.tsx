'use client';
import React, { useState, useEffect, useRef, useCallback, Fragment } from 'react';
import axios from 'axios';
import Webcam from 'react-webcam';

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

function GovHeader() {
    _s();
    const [time, setTime] = (0, ReactModule["useState"])('');
    const [date, setDate] = (0, ReactModule["useState"])('');
    const [day, setDay] = (0, ReactModule["useState"])('');
    (0, ReactModule["useEffect"])({
        "GovHeader.useEffect": () => {
            const tick = {
                "GovHeader.useEffect.tick": () => {
                    const n = new Date();
                    setTime(n.toLocaleTimeString('id-ID', {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit'
                    }).replace(/\./g, ':'));
                    setDate(n.toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric'
                    }));
                    setDay(n.toLocaleDateString('id-ID', {
                        weekday: 'long'
                    }));
                }
            }["GovHeader.useEffect.tick"];
            tick();
            const id = setInterval(tick, 1000);
            return ({
                "GovHeader.useEffect": () => clearInterval(id)
            })["GovHeader.useEffect"];
        }
    }["GovHeader.useEffect"], []);
    return jsxDEV("header", {
        className: "anim-fade-up",
        style: {
            width: '100%',
            padding: '4px 20px 0',
            maxWidth: 1200,
            margin: '0 auto',
            zIndex: 50,
            position: 'relative'
        },
        children: jsxDEV("div", {
            style: {
                borderRadius: 24,
                padding: '12px 24px',
                position: 'relative',
                overflow: 'hidden',
                background: 'linear-gradient(145deg, rgba(15, 23, 42, 0.75) 0%, rgba(5, 12, 28, 0.9) 100%)',
                backdropFilter: 'blur(20px) saturate(120%)',
                WebkitBackdropFilter: 'blur(20px) saturate(120%)',
                border: '1px solid rgba(255, 255, 255, 0.08)',
                borderTop: '1px solid rgba(255, 255, 255, 0.25)',
                borderBottom: '1px solid rgba(0, 0, 0, 0.5)',
                boxShadow: '0 32px 64px rgba(0, 0, 0, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.15), inset 0 0 20px rgba(255, 255, 255, 0.02)'
            },
            children: [
                jsxDEV("div", {
                    style: {
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        right: 0,
                        height: 4,
                        background: 'linear-gradient(90deg, #003087 0%, #003087 35%, #0EA5E9 65%, #38BDF8 100%)',
                        boxShadow: '0 2px 8px rgba(56, 189, 248, 0.4)'
                    }
                }, void 0, false, {
                    fileName: "[project]/src/app/page.tsx",
                    lineNumber: 647,
                    columnNumber: 9
                }, this),
                jsxDEV("div", {
                    style: {
                        maxWidth: 1100,
                        margin: '0 auto',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 16
                    },
                    children: [
                        jsxDEV("div", {
                            style: {
                                display: 'flex',
                                alignItems: 'center',
                                gap: 16
                            },
                            children: [
                                jsxDEV("div", {
                                    style: {
                                        width: 72,
                                        height: 72,
                                        borderRadius: 18,
                                        flexShrink: 0,
                                        background: 'linear-gradient(135deg, rgba(255,255,255,1), rgba(240,249,255,0.95))',
                                        border: '1.5px solid rgba(255,255,255,0.8)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        boxShadow: '0 4px 12px rgba(0,0,0,0.4), inset 0 0 10px rgba(56,189,248,0.2)',
                                        padding: '6px'
                                    },
                                    children: jsxDEV("img", {
                                        src: "https://upload.wikimedia.org/wikipedia/commons/9/9c/Logo_of_Ministry_of_Education_and_Culture_of_Republic_of_Indonesia.svg",
                                        alt: "Logo LPMP",
                                        style: {
                                            width: '100%',
                                            height: '100%',
                                            objectFit: 'contain',
                                            filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.15))'
                                        }
                                    }, void 0, false, {
                                        fileName: "[project]/src/app/page.tsx",
                                        lineNumber: 661,
                                        columnNumber: 15
                                    }, this)
                                }, void 0, false, {
                                    fileName: "[project]/src/app/page.tsx",
                                    lineNumber: 653,
                                    columnNumber: 13
                                }, this),
                                jsxDEV("div", {
                                    style: {
                                        width: 1,
                                        height: 40,
                                        background: 'var(--border-1)'
                                    }
                                }, void 0, false, {
                                    fileName: "[project]/src/app/page.tsx",
                                    lineNumber: 669,
                                    columnNumber: 13
                                }, this),
                                jsxDEV("div", {
                                    children: [
                                        jsxDEV("div", {
                                            style: {
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: 8,
                                                marginBottom: 2
                                            },
                                            children: jsxDEV("span", {
                                                style: {
                                                    fontSize: 10,
                                                    fontWeight: 800,
                                                    letterSpacing: '0.15em',
                                                    color: 'var(--gold-300)',
                                                    background: 'linear-gradient(90deg, rgba(37,99,235,0.2), rgba(242, 169, 0,0.2))',
                                                    border: '1px solid rgba(242, 169, 0,0.3)',
                                                    padding: '3px 8px',
                                                    borderRadius: 6
                                                },
                                                children: "BBPMP JATENG"
                                            }, void 0, false, {
                                                fileName: "[project]/src/app/page.tsx",
                                                lineNumber: 674,
                                                columnNumber: 17
                                            }, this)
                                        }, void 0, false, {
                                            fileName: "[project]/src/app/page.tsx",
                                            lineNumber: 673,
                                            columnNumber: 15
                                        }, this),
                                        jsxDEV("h1", {
                                            style: {
                                                fontSize: 20,
                                                fontWeight: 900,
                                                lineHeight: 1.2,
                                                letterSpacing: '-0.01em'
                                            },
                                            children: [
                                                jsxDEV("span", {
                                                    style: {
                                                        color: '#3B82F6'
                                                    },
                                                    children: "Kemen"
                                                }, void 0, false, {
                                                    fileName: "[project]/src/app/page.tsx",
                                                    lineNumber: 685,
                                                    columnNumber: 17
                                                }, this),
                                                jsxDEV("span", {
                                                    style: {
                                                        color: '#F2A900'
                                                    },
                                                    children: "dikdasmen"
                                                }, void 0, false, {
                                                    fileName: "[project]/src/app/page.tsx",
                                                    lineNumber: 686,
                                                    columnNumber: 17
                                                }, this)
                                            ]
                                        }, void 0, true, {
                                            fileName: "[project]/src/app/page.tsx",
                                            lineNumber: 684,
                                            columnNumber: 15
                                        }, this),
                                        jsxDEV("p", {
                                            style: {
                                                fontSize: 12,
                                                color: '#FFFFFF',
                                                fontWeight: 600,
                                                marginTop: 2
                                            },
                                            children: "BBPMP Jawa Tengah"
                                        }, void 0, false, {
                                            fileName: "[project]/src/app/page.tsx",
                                            lineNumber: 688,
                                            columnNumber: 15
                                        }, this),
                                        jsxDEV("p", {
                                            style: {
                                                fontSize: 10,
                                                color: 'var(--text-2)',
                                                marginTop: 2
                                            },
                                            children: "Buku Tamu Digital"
                                        }, void 0, false, {
                                            fileName: "[project]/src/app/page.tsx",
                                            lineNumber: 691,
                                            columnNumber: 15
                                        }, this)
                                    ]
                                }, void 0, true, {
                                    fileName: "[project]/src/app/page.tsx",
                                    lineNumber: 672,
                                    columnNumber: 13
                                }, this)
                            ]
                        }, void 0, true, {
                            fileName: "[project]/src/app/page.tsx",
                            lineNumber: 651,
                            columnNumber: 11
                        }, this),
                        jsxDEV("div", {
                            style: {
                                flex: 1,
                                minWidth: 0,
                                margin: '0 24px',
                                height: 50,
                                display: 'flex',
                                alignItems: 'center',
                                background: 'rgba(0, 0, 0, 0.35)',
                                borderRadius: 999,
                                border: '1px solid rgba(255, 255, 255, 0.05)',
                                borderTop: '1px solid rgba(0, 0, 0, 0.8)',
                                borderBottom: '1px solid rgba(255, 255, 255, 0.15)',
                                boxShadow: 'inset 0 6px 16px rgba(0, 0, 0, 0.6), 0 2px 4px rgba(255,255,255,0.02)',
                                padding: '0 24px',
                                overflow: 'hidden'
                            },
                            children: jsxDEV("div", {
                                className: "marquee-container",
                                children: jsxDEV("span", {
                                    className: "marquee-content",
                                    style: {
                                        color: '#FFFFFF',
                                        textShadow: '0 2px 4px rgba(0,0,0,0.8)'
                                    },
                                    children: "Selamat datang di Balai Besar Penjaminan Mutu Pendidikan (BBPMP) Provinsi Jawa Tengah — Silakan melakukan registrasi buku tamu."
                                }, void 0, false, {
                                    fileName: "[project]/src/app/page.tsx",
                                    lineNumber: 710,
                                    columnNumber: 15
                                }, this)
                            }, void 0, false, {
                                fileName: "[project]/src/app/page.tsx",
                                lineNumber: 709,
                                columnNumber: 13
                            }, this)
                        }, void 0, false, {
                            fileName: "[project]/src/app/page.tsx",
                            lineNumber: 698,
                            columnNumber: 11
                        }, this),
                        jsxDEV("div", {
                            style: {
                                textAlign: 'right',
                                flexShrink: 0,
                                minWidth: 140
                            },
                            suppressHydrationWarning: true,
                            children: [
                                jsxDEV("p", {
                                    style: {
                                        fontSize: 12,
                                        color: '#F2A900',
                                        fontWeight: 800,
                                        letterSpacing: '0.15em',
                                        textTransform: 'uppercase',
                                        marginBottom: 2,
                                        textShadow: '0 0 12px rgba(242, 169, 0,0.6)',
                                        minHeight: 18
                                    },
                                    children: day
                                }, void 0, false, {
                                    fileName: "[project]/src/app/page.tsx",
                                    lineNumber: 718,
                                    columnNumber: 13
                                }, this),
                                jsxDEV("p", {
                                    style: {
                                        fontFamily: "'JetBrains Mono', monospace",
                                        fontWeight: 800,
                                        fontSize: 36,
                                        color: '#FFFFFF',
                                        letterSpacing: '0.04em',
                                        lineHeight: 1,
                                        textShadow: '0 0 20px rgba(242, 169, 0, 0.5), 0 2px 8px rgba(0,0,0,0.9)'
                                    },
                                    children: time
                                }, void 0, false, {
                                    fileName: "[project]/src/app/page.tsx",
                                    lineNumber: 721,
                                    columnNumber: 13
                                }, this),
                                jsxDEV("p", {
                                    style: {
                                        fontSize: 13,
                                        color: '#F2A900',
                                        marginTop: 6,
                                        fontWeight: 600,
                                        letterSpacing: '0.05em'
                                    },
                                    children: date
                                }, void 0, false, {
                                    fileName: "[project]/src/app/page.tsx",
                                    lineNumber: 731,
                                    columnNumber: 13
                                }, this)
                            ]
                        }, void 0, true, {
                            fileName: "[project]/src/app/page.tsx",
                            lineNumber: 717,
                            columnNumber: 11
                        }, this)
                    ]
                }, void 0, true, {
                    fileName: "[project]/src/app/page.tsx",
                    lineNumber: 648,
                    columnNumber: 9
                }, this)
            ]
        }, void 0, true, {
            fileName: "[project]/src/app/page.tsx",
            lineNumber: 637,
            columnNumber: 7
        }, this)
    }, void 0, false, {
        fileName: "[project]/src/app/page.tsx",
        lineNumber: 636,
        columnNumber: 5
    }, this);
}



export default GovHeader;

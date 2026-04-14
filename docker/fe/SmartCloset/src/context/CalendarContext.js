/**
 * CalendarContext
 * 옷장 화면에서 "오늘 착장 확정"을 하면 캘린더에 자동 기록됩니다.
 * ⚠️ [DEV ONLY] 현재 메모리 상태만 유지 — TODO: AsyncStorage/API 연동
 */
import React, { createContext, useContext, useState, useCallback } from 'react';

const CalendarContext = createContext(null);

const dateKey = (date = new Date()) => {
    const d = date instanceof Date ? date : new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export function CalendarProvider({ children }) {
    const [records, setRecords] = useState({});

    /**
     * 옷장에서 "오늘 착장 확정"했을 때 호출
     * @param {Array} clothItems - { part, emoji, label, color } 배열
     * @param {string[]} tags - 태그 배열
     */
    const confirmTodayOutfit = useCallback((clothItems, tags = []) => {
        const key = dateKey();
        setRecords(prev => ({
            ...prev,
            [key]: {
                key,
                items: clothItems,
                tags,
                note: '',
                mood: '😊',
                confirmedFromCloset: true,
                confirmedAt: new Date().toISOString(),
            },
        }));
    }, []);

    /**
     * 옷장에서 "오늘 착장 확정" 취소 시 호출
     */
    const cancelTodayOutfit = useCallback(() => {
        const key = dateKey();
        setRecords(prev => {
            const next = { ...prev };
            delete next[key];
            return next;
        });
    }, []);

    /**
     * 임의 날짜 기록 저장/업데이트 (캘린더 화면에서 직접 추가/편집 시 사용)
     */
    const saveRecord = useCallback((record) => {
        setRecords(prev => ({ ...prev, [record.key]: record }));
    }, []);

    /**
     * 날짜 기록 삭제
     */
    const deleteRecord = useCallback((key) => {
        setRecords(prev => {
            const next = { ...prev };
            delete next[key];
            return next;
        });
    }, []);

    /**
     * 오늘 기록 확인
     */
    const getTodayRecord = useCallback(() => {
        return records[dateKey()] ?? null;
    }, [records]);

    return (
        <CalendarContext.Provider value={{
            records,
            confirmTodayOutfit,
            cancelTodayOutfit,
            saveRecord,
            deleteRecord,
            getTodayRecord,
            dateKey,
        }}>
            {children}
        </CalendarContext.Provider>
    );
}

export function useCalendar() {
    const ctx = useContext(CalendarContext);
    if (!ctx) throw new Error('useCalendar must be used within CalendarProvider');
    return ctx;
}

import React, { useState, useMemo } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity,
    ScrollView, Dimensions, Modal, TextInput
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../../constants/colors';
import { useCalendar } from '../../context/CalendarContext';

const { width: W } = Dimensions.get('window');

// ── 필터 상수 ────────────────────────────────────────────
const PERIOD_FILTERS = [
    { key: 'month', label: '이번 달' },
    { key: '3month', label: '최근 3개월' },
    { key: '6month', label: '최근 6개월' },
    { key: 'all', label: '전체' },
    { key: 'custom', label: '직접 설정' },
];
const SEASON_FILTERS = [
    { key: 'all', label: '전체 계절' },
    { key: '봄', label: '🌸 봄' },
    { key: '여름', label: '☀️ 여름' },
    { key: '가을', label: '🍂 가을' },
    { key: '겨울', label: '❄️ 겨울' },
];
const SORT_TABS = ['많이 입은 옷', '자주 쓴 태그', '요일 패턴', '기분 기록'];
const WEEKDAYS_KR = ['일', '월', '화', '수', '목', '금', '토'];
const SEASON_TAGS = ['#봄', '#여름', '#가을', '#겨울'];
const PASTEL_BAR = ['#B5C9C3', '#D4A5A5', '#A5B4D4', '#C7B5D4', '#D4CCA5', '#A5D4B5', '#E8D4D4'];

// ── 날짜 범위 계산 ───────────────────────────────────────
function getDateRange(periodKey, customRange) {
    if (periodKey === 'custom' && customRange?.start && customRange?.end) {
        return { start: customRange.start, end: customRange.end };
    }

    const now = new Date();
    const end = new Date(now.getFullYear(), now.getMonth() + 1, 0); // 이번달 마지막일
    let start;
    if (periodKey === 'month') {
        start = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (periodKey === '3month') {
        start = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    } else if (periodKey === '6month') {
        start = new Date(now.getFullYear(), now.getMonth() - 5, 1);
    } else {
        start = new Date(2000, 0, 1);
    }
    return { start, end };
}

// ── 인라인 바 차트 (외부 라이브러리 없이) ────────────────
function MiniBarChart({ data, maxVal, color = COLORS.primary }) {
    // data: [{ label, value }]
    const max = maxVal ?? Math.max(...data.map(d => d.value), 1);
    const BAR_MAX_W = W - 32 - 80 - 16; // 전체 너비 - 패딩 - 레이블
    return (
        <View style={{ gap: 10 }}>
            {data.map((d, i) => (
                <View key={d.label ?? i} style={chartStyles.barRow}>
                    <Text style={chartStyles.barLabel} numberOfLines={1}>{d.label}</Text>
                    <View style={chartStyles.barTrack}>
                        <View style={[chartStyles.barFill, {
                            width: Math.max((d.value / max) * BAR_MAX_W, 4),
                            backgroundColor: PASTEL_BAR[i % PASTEL_BAR.length],
                        }]} />
                    </View>
                    <Text style={chartStyles.barVal}>{d.value}회</Text>
                </View>
            ))}
        </View>
    );
}

// ── 요일 히트맵 ──────────────────────────────────────────
function WeekdayHeatmap({ dayCounts }) {
    const maxVal = Math.max(...Object.values(dayCounts), 1);
    return (
        <View style={chartStyles.heatMapRow}>
            {WEEKDAYS_KR.map((wd, i) => {
                const val = dayCounts[i] ?? 0;
                const intensity = val / maxVal;
                return (
                    <View key={wd} style={chartStyles.heatCell}>
                        <View style={[chartStyles.heatCircle, {
                            backgroundColor: `rgba(108, 99, 255, ${0.1 + intensity * 0.85})`,
                        }]}>
                            <Text style={[chartStyles.heatNum, { color: intensity > 0.6 ? '#fff' : COLORS.textPrimary }]}>
                                {val}
                            </Text>
                        </View>
                        <Text style={chartStyles.heatLabel}>{wd}</Text>
                    </View>
                );
            })}
        </View>
    );
}

// ── 기분 분포 ────────────────────────────────────────────
function MoodBubbles({ moodCounts }) {
    const entries = Object.entries(moodCounts).sort((a, b) => b[1] - a[1]);
    const total = entries.reduce((s, [, v]) => s + v, 0) || 1;
    return (
        <View style={chartStyles.moodWrap}>
            {entries.map(([emoji, count]) => {
                const ratio = count / total;
                const size = 32 + ratio * 48;
                return (
                    <View key={emoji} style={chartStyles.moodItem}>
                        <View style={[chartStyles.moodCircle, {
                            width: size, height: size, borderRadius: size / 2,
                            backgroundColor: COLORS.primary + Math.round(ratio * 0.6 * 255).toString(16).padStart(2, '0'),
                        }]}>
                            <Text style={{ fontSize: size * 0.5 }}>{emoji}</Text>
                        </View>
                        <Text style={chartStyles.moodCount}>{count}회</Text>
                    </View>
                );
            })}
        </View>
    );
}

// ── 요약 카드 ────────────────────────────────────────────
function SummaryCards({ stats }) {
    const cards = [
        { label: '총 기록', value: stats.totalDays, unit: '일', emoji: '📅' },
        { label: '총 착용 아이템', value: stats.totalItems, unit: '건', emoji: '👗' },
        { label: '가장 많이 입은 날', value: stats.maxItemsInDay, unit: '벌', emoji: '✨' },
        { label: '연속 기록', value: stats.streak, unit: '일', emoji: '🔥' },
    ];
    return (
        <View style={chartStyles.summaryRow}>
            {cards.map(c => (
                <View key={c.label} style={chartStyles.summaryCard}>
                    <Text style={{ fontSize: 22 }}>{c.emoji}</Text>
                    <Text style={chartStyles.summaryNum}>{c.value}<Text style={chartStyles.summaryUnit}>{c.unit}</Text></Text>
                    <Text style={chartStyles.summaryLabel}>{c.label}</Text>
                </View>
            ))}
        </View>
    );
}

// ── 직접 설정 모달 ─────────────────────────────────────────
// 간단한 시작-종료 날짜 입력 UI. (실제 달력 라이브러리 연동 권장)
function CustomDateModal({ visible, onClose, onConfirm }) {
    const [st, setSt] = useState('2024-01-01');
    const [ed, setEd] = useState('2024-12-31');

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <View style={sStyles.modalOverlay}>
                <View style={sStyles.modalCard}>
                    <Text style={sStyles.modalTitle}>기간 직접 설정</Text>
                    <Text style={sStyles.modalSub}>YYYY-MM-DD 형식으로 입력하세요</Text>
                    <Text style={sStyles.label}>시작일</Text>
                    <TextInput style={sStyles.input} value={st} onChangeText={setSt} keyboardType="numeric" />
                    <Text style={sStyles.label}>종료일</Text>
                    <TextInput style={sStyles.input} value={ed} onChangeText={setEd} keyboardType="numeric" />
                    <View style={sStyles.btnRow}>
                        <TouchableOpacity style={[sStyles.btn, sStyles.btnCancel]} onPress={onClose}>
                            <Text style={sStyles.btnCancelText}>취소</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[sStyles.btn, sStyles.btnConfirm]} onPress={() => onConfirm(st, ed)}>
                            <Text style={sStyles.btnConfirmText}>확인</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 메인
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export default function ClosetStatsScreen({ navigation }) {
    const insets = useSafeAreaInsets();
    const { records } = useCalendar();

    const [period, setPeriod] = useState('month');
    const [season, setSeason] = useState('all');
    const [sortTab, setSortTab] = useState(0);
    const [customRange, setCustomRange] = useState({ start: null, end: null });
    const [showCustomModal, setShowCustomModal] = useState(false);

    // ── 필터링된 레코드 ─────────────────────────────────
    const filteredRecords = useMemo(() => {
        const { start, end } = getDateRange(period, customRange);
        return Object.values(records).filter(rec => {
            const d = new Date(rec.key);
            if (d < start || d > end) return false;
            if (season !== 'all') {
                const hasSeason = rec.tags?.some(t => t === `#${season}`);
                if (!hasSeason) return false;
            }
            return true;
        });
    }, [records, period, season, customRange]);

    // ── 통계 연산 ────────────────────────────────────────
    const stats = useMemo(() => {
        const totalDays = filteredRecords.length;
        const allItems = filteredRecords.flatMap(r => r.items ?? []);
        const totalItems = allItems.length;

        // 많이 입은 옷 (label 기준)
        const clothCount = {};
        allItems.forEach(it => {
            if (!it.label) return;
            clothCount[it.label] = (clothCount[it.label] ?? 0) + 1;
        });
        const topCloths = Object.entries(clothCount)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10)
            .map(([label, value]) => {
                const ex = allItems.find(i => i.label === label);
                return { label: `${ex?.emoji ?? '👕'} ${label}`, value };
            });

        // 자주 쓴 태그
        const tagCount = {};
        filteredRecords.forEach(r => (r.tags ?? []).forEach(t => {
            tagCount[t] = (tagCount[t] ?? 0) + 1;
        }));
        const topTags = Object.entries(tagCount)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 10)
            .map(([label, value]) => ({ label, value }));

        // 요일별 착용 수
        const dayCounts = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 };
        filteredRecords.forEach(r => {
            const d = new Date(r.key);
            dayCounts[d.getDay()] = (dayCounts[d.getDay()] ?? 0) + 1;
        });

        // 기분 분포
        const moodCounts = {};
        filteredRecords.forEach(r => {
            if (r.mood) moodCounts[r.mood] = (moodCounts[r.mood] ?? 0) + 1;
        });

        // 월별 착용 횟수 (최근 6개월)
        const monthMap = {};
        filteredRecords.forEach(r => {
            const d = new Date(r.key);
            const mk = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            monthMap[mk] = (monthMap[mk] ?? 0) + 1;
        });
        const monthBars = Object.entries(monthMap)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([key, value]) => {
                const [y, m] = key.split('-');
                return { label: `${m}월`, value };
            });

        // 가장 많이 입은 날 아이템 수
        const maxItemsInDay = filteredRecords.reduce((mx, r) => Math.max(mx, r.items?.length ?? 0), 0);

        // 연속 기록 (오늘부터 역방향)
        let streak = 0;
        const keySet = new Set(filteredRecords.map(r => r.key));
        const now = new Date();
        for (let i = 0; i < 365; i++) {
            const d = new Date(now);
            d.setDate(d.getDate() - i);
            const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            if (keySet.has(k)) streak++;
            else if (i > 0) break;
        }

        return { totalDays, totalItems, topCloths, topTags, dayCounts, moodCounts, monthBars, maxItemsInDay, streak };
    }, [filteredRecords]);

    const TAB_CONTENT = [
        // 많이 입은 옷
        <View key="cloth">
            {stats.topCloths.length > 0 ? (
                <>
                    <Text style={sStyles.sectionTitle}>🏆 많이 입은 옷 Top {stats.topCloths.length}</Text>
                    <MiniBarChart data={stats.topCloths} />
                </>
            ) : (
                <EmptyState icon="👕" text="착용 기록이 없어요" />
            )}

            {stats.monthBars.length > 0 && (
                <View style={{ marginTop: 24 }}>
                    <Text style={sStyles.sectionTitle}>📊 월별 착용 횟수</Text>
                    <MiniBarChart data={stats.monthBars} color={COLORS.primaryLight} />
                </View>
            )}
        </View>,

        // 자주 쓴 태그
        <View key="tag">
            {stats.topTags.length > 0 ? (
                <>
                    <Text style={sStyles.sectionTitle}>🏷 자주 쓴 태그 Top {stats.topTags.length}</Text>
                    <MiniBarChart data={stats.topTags} />
                </>
            ) : (
                <EmptyState icon="🏷" text="태그 기록이 없어요" />
            )}

            {/* 계절 태그 분포 */}
            <View style={{ marginTop: 24 }}>
                <Text style={sStyles.sectionTitle}>🌿 계절별 태그 분포</Text>
                <View style={chartStyles.seasonRow}>
                    {SEASON_TAGS.map(tag => {
                        const found = stats.topTags.find(t => t.label === tag);
                        return (
                            <View key={tag} style={chartStyles.seasonCard}>
                                <Text style={chartStyles.seasonEmoji}>
                                    {tag === '#봄' ? '🌸' : tag === '#여름' ? '☀️' : tag === '#가을' ? '🍂' : '❄️'}
                                </Text>
                                <Text style={chartStyles.seasonNum}>{found?.value ?? 0}</Text>
                                <Text style={chartStyles.seasonLabel}>{tag}</Text>
                            </View>
                        );
                    })}
                </View>
            </View>
        </View>,

        // 요일 패턴
        <View key="weekday">
            <Text style={sStyles.sectionTitle}>📆 요일별 착용 횟수</Text>
            <WeekdayHeatmap dayCounts={stats.dayCounts} />
            <View style={{ marginTop: 20 }}>
                <Text style={sStyles.sectionTitle}>📅 월별 기록</Text>
                {stats.monthBars.length > 0
                    ? <MiniBarChart data={stats.monthBars} />
                    : <EmptyState icon="📅" text="월별 기록이 없어요" />
                }
            </View>
        </View>,

        // 기분 기록
        <View key="mood">
            <Text style={sStyles.sectionTitle}>😊 기분 분포</Text>
            {Object.keys(stats.moodCounts).length > 0 ? (
                <MoodBubbles moodCounts={stats.moodCounts} />
            ) : (
                <EmptyState icon="😊" text="기분 기록이 없어요" />
            )}
        </View>,
    ];

    return (
        <View style={[sStyles.container, { paddingTop: insets.top }]}>
            {/* 헤더 */}
            <View style={sStyles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={sStyles.backBtn}>
                    <Text style={sStyles.backText}>← 뒤로</Text>
                </TouchableOpacity>
                <Text style={sStyles.headerTitle}>📊 옷장 통계</Text>
                <View style={{ width: 56 }} />
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>

                {/* ── 기간 필터 ── */}
                <View style={sStyles.filterSection}>
                    <Text style={sStyles.filterLabel}>기간</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ gap: 8, paddingRight: 16 }}>
                        {PERIOD_FILTERS.map(f => (
                            <TouchableOpacity
                                key={f.key}
                                style={[sStyles.filterChip, period === f.key && sStyles.filterChipActive]}
                                onPress={() => {
                                    if (f.key === 'custom') {
                                        setShowCustomModal(true);
                                    } else {
                                        setPeriod(f.key);
                                    }
                                }}
                                activeOpacity={0.8}
                            >
                                <Text style={[sStyles.filterChipText, period === f.key && { color: '#fff' }]}>
                                    {f.label}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                </View>

                {/* ── 계절 필터 ── */}
                <View style={[sStyles.filterSection, { paddingTop: 0 }]}>
                    <Text style={sStyles.filterLabel}>계절</Text>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ gap: 8, paddingRight: 16 }}>
                        {SEASON_FILTERS.map(f => (
                            <TouchableOpacity
                                key={f.key}
                                style={[sStyles.filterChip, season === f.key && sStyles.filterChipActive]}
                                onPress={() => setSeason(f.key)}
                                activeOpacity={0.8}
                            >
                                <Text style={[sStyles.filterChipText, season === f.key && { color: '#fff' }]}>
                                    {f.label}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                </View>

                {/* ── 요약 카드 ── */}
                <SummaryCards stats={stats} />

                {/* ── 분석 탭 ── */}
                <View style={sStyles.tabSection}>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ gap: 8, paddingBottom: 4 }}>
                        {SORT_TABS.map((tab, i) => (
                            <TouchableOpacity
                                key={tab}
                                style={[sStyles.sortTab, sortTab === i && sStyles.sortTabActive]}
                                onPress={() => setSortTab(i)}
                                activeOpacity={0.8}
                            >
                                <Text style={[sStyles.sortTabText, sortTab === i && { color: '#fff' }]}>
                                    {tab}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                </View>

                {/* ── 탭 콘텐츠 ── */}
                <View style={sStyles.tabContent}>
                    {TAB_CONTENT[sortTab]}
                </View>
            </ScrollView>

            <CustomDateModal
                visible={showCustomModal}
                onClose={() => setShowCustomModal(false)}
                onConfirm={(stLabel, edLabel) => {
                    const start = new Date(stLabel);
                    const end = new Date(edLabel);
                    if (!isNaN(start.getTime()) && !isNaN(end.getTime())) {
                        setCustomRange({ start, end });
                        setPeriod('custom');
                        setShowCustomModal(false);
                    }
                }}
            />
        </View>
    );
}

function EmptyState({ icon, text }) {
    return (
        <View style={chartStyles.emptyWrap}>
            <Text style={{ fontSize: 36 }}>{icon}</Text>
            <Text style={chartStyles.emptyText}>{text}</Text>
            <Text style={chartStyles.emptyDesc}>기간을 바꾸거나 기록을 더 추가해보세요!</Text>
        </View>
    );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 스타일
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const sStyles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    header: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 16, paddingVertical: 12,
        backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border,
    },
    backBtn: { width: 56 },
    backText: { color: COLORS.primary, fontSize: 14, fontWeight: '600' },
    headerTitle: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary },

    filterSection: {
        paddingHorizontal: 16, paddingTop: 14, paddingBottom: 6, gap: 8,
    },
    filterLabel: {
        fontSize: 11, fontWeight: '700', color: COLORS.textSecondary,
        textTransform: 'uppercase', letterSpacing: 0.5,
    },
    filterChip: {
        borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 20,
        paddingHorizontal: 14, paddingVertical: 7, backgroundColor: COLORS.surface,
    },
    filterChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
    filterChipText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },

    tabSection: {
        paddingHorizontal: 16, marginTop: 8, marginBottom: 4,
    },
    sortTab: {
        borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 20,
        paddingHorizontal: 16, paddingVertical: 8, backgroundColor: COLORS.surface,
    },
    sortTabActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
    sortTabText: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary },

    tabContent: {
        marginHorizontal: 16, marginTop: 6, backgroundColor: COLORS.surface,
        borderRadius: 20, padding: 16,
        borderWidth: 1, borderColor: COLORS.border,
        shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.06, shadowRadius: 8, elevation: 3,
    },
    sectionTitle: {
        fontSize: 14, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 14,
    },
    
    // 모달용
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' },
    modalCard: { width: 300, backgroundColor: COLORS.surface, padding: 24, borderRadius: 16, elevation: 5 },
    modalTitle: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary, textAlign: 'center', marginBottom: 4 },
    modalSub: { fontSize: 12, color: COLORS.textSecondary, textAlign: 'center', marginBottom: 20 },
    label: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 8 },
    input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, padding: 12, marginBottom: 16, fontSize: 15, color: COLORS.textPrimary },
    btnRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
    btn: { flex: 1, paddingVertical: 14, borderRadius: 10, alignItems: 'center' },
    btnCancel: { backgroundColor: COLORS.background },
    btnConfirm: { backgroundColor: COLORS.primary },
    btnCancelText: { color: COLORS.textSecondary, fontWeight: '700' },
    btnConfirmText: { color: '#fff', fontWeight: '700' },
});

const chartStyles = StyleSheet.create({
    // 바 차트
    barRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    barLabel: { width: 72, fontSize: 11, fontWeight: '600', color: COLORS.textSecondary, textAlign: 'right' },
    barTrack: {
        flex: 1, height: 22, backgroundColor: COLORS.background,
        borderRadius: 8, overflow: 'hidden',
    },
    barFill: { height: '100%', borderRadius: 8 },
    barVal: { width: 28, fontSize: 11, fontWeight: '700', color: COLORS.textPrimary, textAlign: 'right' },

    // 히트맵
    heatMapRow: { flexDirection: 'row', justifyContent: 'space-around', paddingVertical: 8 },
    heatCell: { alignItems: 'center', gap: 4 },
    heatCircle: {
        width: 38, height: 38, borderRadius: 19,
        alignItems: 'center', justifyContent: 'center',
    },
    heatNum: { fontSize: 13, fontWeight: '800' },
    heatLabel: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },

    // 기분 버블
    moodWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, justifyContent: 'center', paddingVertical: 12 },
    moodItem: { alignItems: 'center', gap: 4 },
    moodCircle: { alignItems: 'center', justifyContent: 'center' },
    moodCount: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },

    // 요약 카드
    summaryRow: {
        flexDirection: 'row', flexWrap: 'wrap', gap: 10,
        marginHorizontal: 16, marginTop: 14, marginBottom: 8,
    },
    summaryCard: {
        flex: 1, minWidth: (W - 32 - 10) / 2 - 10,
        backgroundColor: COLORS.surface, borderRadius: 16, padding: 14,
        alignItems: 'center', gap: 4,
        borderWidth: 1, borderColor: COLORS.border,
        shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05, shadowRadius: 6, elevation: 2,
    },
    summaryNum: { fontSize: 24, fontWeight: '900', color: COLORS.primary },
    summaryUnit: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
    summaryLabel: { fontSize: 11, color: COLORS.textSecondary, textAlign: 'center' },

    // 계절 분포
    seasonRow: { flexDirection: 'row', gap: 8, justifyContent: 'space-around' },
    seasonCard: {
        flex: 1, backgroundColor: COLORS.background, borderRadius: 14, padding: 12,
        alignItems: 'center', gap: 4, borderWidth: 1, borderColor: COLORS.border,
    },
    seasonEmoji: { fontSize: 22 },
    seasonNum: { fontSize: 18, fontWeight: '800', color: COLORS.primary },
    seasonLabel: { fontSize: 10, fontWeight: '600', color: COLORS.textSecondary },

    // 빈 상태
    emptyWrap: { alignItems: 'center', paddingVertical: 32, gap: 8 },
    emptyText: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
    emptyDesc: { fontSize: 12, color: COLORS.textSecondary, textAlign: 'center' },
});

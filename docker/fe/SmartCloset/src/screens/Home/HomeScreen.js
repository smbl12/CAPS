import React, { useState, useRef, useCallback } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, ScrollView,
    Animated, Dimensions, BackHandler, Alert
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { COLORS } from '../../constants/colors';

const { width: W } = Dimensions.get('window');
const WIDGET_W = (W - 48) / 2;   // 양쪽 패딩(16×2) + 가운데 갭(16)

// ⚠️ [DEV ONLY] 더미 데이터 — 빈 상태로 초기화 (API 연동 준비)
const WEATHER_DUMMY = {
    city: '서울', district: '강남구',
    temp: 0, feel: 0, high: 0, low: 0,
    icon: '☀️', desc: '데이터 로딩 중...',
    humidity: 0, wind: '-',
    weekly: [],
};

const NOTIFICATIONS = [];
const REC_FEEDS = [];
const OUTFIT_RECS = [];
const TRENDS = [];

const BASE_ITEMS = 3;   // 접힌 상태 항목 수

// ── 날씨 위젯 ─────────────────────────────────────────
function WeatherWidget({ user, height }) {
    const [expanded, setExpanded] = useState(false);
    const anim = useRef(new Animated.Value(0)).current;

    const toggle = () => {
        Animated.timing(anim, { 
            toValue: expanded ? 0 : 1, 
            duration: 250,
            useNativeDriver: false 
        }).start();
        setExpanded(v => !v);
    };

    const w = WEATHER_DUMMY;
    const locationLabel = user?.city
        ? `${user.city} ${user.district ?? ''}`
        : `${w.city}·${w.district}`;

    const expandH = anim.interpolate({ inputRange: [0, 1], outputRange: [0, 170] });

    return (
        <View style={[styles.widgetCard, { minHeight: height }]}>
            {/* 기본 뷰 */}
            <View style={styles.widgetHeader}>
                <Text style={styles.widgetTitle}>🌤 날씨</Text>
                <TouchableOpacity onPress={toggle}>
                    <Text style={styles.expandHint}>{expanded ? '▲' : '▼'}</Text>
                </TouchableOpacity>
            </View>
            <Text style={styles.weatherLocation}>{locationLabel}</Text>
            <View style={styles.weatherMain}>
                <Text style={styles.weatherIcon}>{w.icon}</Text>
                <View>
                    <Text style={styles.weatherTemp}>{w.temp}°</Text>
                    <Text style={styles.weatherDesc}>{w.desc}</Text>
                </View>
            </View>
            <Text style={styles.weatherFeel}>체감 {w.feel}°  습도 {w.humidity}%</Text>
            <Text style={styles.weatherFeel}>최고 {w.high}° / 최저 {w.low}°</Text>

            {/* 확장: 주간 예보 */}
            <Animated.View style={{ height: expandH, overflow: 'hidden' }}>
                <View style={styles.divider} />
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={styles.weekRow}>
                        {w.weekly.map(d => (
                            <View key={d.day} style={styles.dayCell}>
                                <Text style={styles.dayLabel}>{d.day}</Text>
                                <Text style={{ fontSize: 14 }}>{d.icon}</Text>
                                <Text style={styles.dayHigh}>{d.high}°</Text>
                                <Text style={styles.dayLow}>{d.low}°</Text>
                            </View>
                        ))}
                    </View>
                </ScrollView>
                <Text style={[styles.weatherFeel, { marginTop: 6 }]}>💨 {w.wind}</Text>
            </Animated.View>
        </View>
    );
}

// ── 오른쪽 4탭 위젯 ───────────────────────────────────
const RIGHT_TABS = [
    { key: 'noti', label: '🔔', fullLabel: '알림' },
    { key: 'rec', label: '✨', fullLabel: '추천' },
    { key: 'trend', label: '📈', fullLabel: '트렌드' },
];

// 비로그인 잠금 - 알림/추천에만 적용
function LoginRequiredPlaceholder({ onLogin }) {
    return (
        <View style={styles.lockInline}>
            <Text style={{ fontSize: 18 }}>🔒</Text>
            <Text style={styles.lockText}>로그인 후 이용 가능해요</Text>
            <TouchableOpacity onPress={onLogin} style={styles.lockBtn}>
                <Text style={styles.lockBtnText}>로그인</Text>
            </TouchableOpacity>
        </View>
    );
}

function NotifTab({ isLoggedIn, onLogin }) {
    if (!isLoggedIn) return <LoginRequiredPlaceholder onLogin={onLogin} />;
    return (
        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 16 }}>
            {NOTIFICATIONS.map(n => (
                <View key={n.id} style={styles.notifRow}>
                    <Text style={{ fontSize: 12 }}>{n.emoji}</Text>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.notifMsg} numberOfLines={2}>{n.msg}</Text>
                        <Text style={styles.notifTime}>{n.time}</Text>
                    </View>
                </View>
            ))}
        </ScrollView>
    );
}

function RecTab({ isLoggedIn, onLogin, nav }) {
    if (!isLoggedIn) return <LoginRequiredPlaceholder onLogin={onLogin} />;
    return (
        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 16 }}>
            {REC_FEEDS.map(f => (
                <TouchableOpacity key={f.id} style={styles.recRow}
                    onPress={() => nav?.('Community')} activeOpacity={0.8}>
                    <View style={[styles.recThumb, { backgroundColor: f.color }]}>
                        <Text style={{ fontSize: 13 }}>{f.emoji}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.recUser}>{f.user}</Text>
                        <Text style={styles.recTag}>{f.tag}</Text>
                    </View>
                    <Text style={{ color: COLORS.primary, fontSize: 10, fontWeight: '700' }}>보기</Text>
                </TouchableOpacity>
            ))}
        </ScrollView>
    );
}


function TrendTab() {
    return (
        <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingBottom: 16 }}>
            {TRENDS.map((t, i) => (
                <View key={t.id} style={styles.trendRow}>
                    <Text style={styles.trendRank}>{i + 1}</Text>
                    <Text style={styles.trendTag}>{t.tag}</Text>
                    <View style={{ flex: 1 }} />
                    <Text style={styles.trendCount}>{t.count}</Text>
                    <Text style={{ fontSize: 10, color: t.up ? COLORS.success : COLORS.error }}>
                        {t.up ? '▲' : '▼'}
                    </Text>
                </View>
            ))}
        </ScrollView>
    );
}

function ActivityWidget({ nav, isLoggedIn, onLogin, height }) {
    const [tab, setTab] = useState(0);

    const tabProps = { isLoggedIn, onLogin, nav };
    const CONTENT = [
        <NotifTab {...tabProps} />,
        <RecTab   {...tabProps} />,
        <TrendTab  {...tabProps} />,
    ];

    return (
        <View style={[styles.widgetCard, { height, flexShrink: 0 }]}>
            {/* 탭 헤더 */}
            <View style={styles.actTabBar}>
                {RIGHT_TABS.map((t, i) => (
                    <TouchableOpacity key={t.key}
                        style={[styles.actTab, tab === i && styles.actTabActive]}
                        onPress={() => setTab(i)}
                        activeOpacity={0.8}
                    >
                        <Text style={styles.actTabEmoji}>{t.label}</Text>
                        {tab === i && <Text style={styles.actTabLabel}>{t.fullLabel}</Text>}
                    </TouchableOpacity>
                ))}
            </View>

            {/* 내부 콘텐츠는 ScrollView로 스크롤 가능하게 처리 */}
            <View style={{ flex: 1, marginTop: 4 }}>
                {CONTENT[tab]}
            </View>
        </View>
    );
}

// ── 메인 ──────────────────────────────────────────────
const WIDGET_BASE_H = 230;  // 두 위젯의 공통 최소 높이

export default function HomeScreen({ navigation }) {
    const insets = useSafeAreaInsets();
    const { isLoggedIn, user } = useAuth();
    const nav = useCallback((screen, params) => navigation?.navigate(screen, params), [navigation]);

    useFocusEffect(
        useCallback(() => {
            const onBackPress = () => {
                Alert.alert('앱 종료', '앱을 종료하시겠습니까?', [
                    { text: '취소', style: 'cancel' },
                    { text: '종료', style: 'destructive', onPress: () => BackHandler.exitApp() },
                ]);
                return true;
            };

            const subscription = BackHandler.addEventListener('hardwareBackPress', onBackPress);
            return () => subscription.remove?.() || BackHandler.removeEventListener?.('hardwareBackPress', onBackPress);
        }, [])
    );

    return (
        <ScrollView
            style={[styles.container, { paddingTop: insets.top }]}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 24 }}
        >
            {/* 인사 */}
            <View style={styles.greeting}>
                <View>
                    <Text style={styles.greetingHello}>
                        {isLoggedIn ? `안녕하세요, ${user?.name ?? ''}님 👋` : '스마트 옷장에 오신 걸 환영해요 👗'}
                    </Text>
                    <Text style={styles.greetingDate}>
                        {new Date().toLocaleDateString('ko-KR', { month: 'long', day: 'numeric', weekday: 'short' })}
                    </Text>
                </View>
                {!isLoggedIn && (
                    <TouchableOpacity style={styles.loginSmallBtn} onPress={() => nav('Login')}>
                        <Text style={styles.loginSmallText}>로그인</Text>
                    </TouchableOpacity>
                )}
            </View>

            {/* 위젯 행 — 같은 높이 유지 */}
            <View style={styles.widgetRow}>
                <WeatherWidget user={user} height={WIDGET_BASE_H} />
                <ActivityWidget
                    nav={nav}
                    isLoggedIn={isLoggedIn}
                    onLogin={() => nav('Login')}
                    height={WIDGET_BASE_H}
                />
            </View>

            {/* 홈 메인 컨텐츠 자리 */}
            <View style={styles.comingSoon}>
                <Text style={styles.comingSoonText}>👗 옷장 요약 · 오늘의 추천 코디</Text>
                <Text style={styles.comingSoonSub}>곧 업데이트됩니다</Text>
            </View>
        </ScrollView>
    );
}

// ── 스타일 ────────────────────────────────────────────
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },

    greeting: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16 },
    greetingHello: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
    greetingDate: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
    loginSmallBtn: { backgroundColor: COLORS.primary, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6 },
    loginSmallText: { color: '#fff', fontWeight: '700', fontSize: 12 },

    widgetRow: { flexDirection: 'row', paddingHorizontal: 16, gap: 16, alignItems: 'stretch' },
    widgetCard: {
        width: WIDGET_W, backgroundColor: COLORS.surface, borderRadius: 18,
        padding: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.08, shadowRadius: 10, elevation: 4,
        borderWidth: 1, borderColor: COLORS.border,
    },
    widgetHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 },
    widgetTitle: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 },
    expandHint: { fontSize: 11, color: COLORS.primary, fontWeight: '700' },
    divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 8 },

    // 날씨
    weatherLocation: { fontSize: 10, color: COLORS.textLight, marginBottom: 6 },
    weatherMain: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 2 },
    weatherIcon: { fontSize: 28 },
    weatherTemp: { fontSize: 26, fontWeight: '800', color: COLORS.textPrimary, lineHeight: 30 },
    weatherDesc: { fontSize: 11, color: COLORS.textSecondary },
    weatherFeel: { fontSize: 10, color: COLORS.textLight },
    weekRow: { flexDirection: 'row', gap: 8 },
    dayCell: { alignItems: 'center', gap: 2, minWidth: 28 },
    dayLabel: { fontSize: 10, color: COLORS.textSecondary, fontWeight: '600' },
    dayHigh: { fontSize: 10, color: COLORS.textPrimary, fontWeight: '700' },
    dayLow: { fontSize: 10, color: COLORS.textLight },

    // 활동 탭
    actTabBar: { flexDirection: 'row', gap: 2, marginBottom: 10 },
    actTab: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 4, borderRadius: 8, backgroundColor: COLORS.background },
    actTabActive: { backgroundColor: COLORS.primary + '18' },
    actTabEmoji: { fontSize: 13 },
    actTabLabel: { fontSize: 9, color: COLORS.primary, fontWeight: '700', marginTop: 1 },

    // 로그인 잠금 인라인
    lockInline: { alignItems: 'center', gap: 6, paddingVertical: 12 },
    lockText: { fontSize: 11, color: COLORS.textSecondary, textAlign: 'center' },
    lockBtn: { backgroundColor: COLORS.primary, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 5 },
    lockBtnText: { color: '#fff', fontWeight: '700', fontSize: 11 },

    notifRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
    notifMsg: { fontSize: 10, color: COLORS.textPrimary, lineHeight: 14 },
    notifTime: { fontSize: 9, color: COLORS.textLight, marginTop: 1 },

    recRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    recThumb: { width: 30, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
    recUser: { fontSize: 10, fontWeight: '700', color: COLORS.textPrimary },
    recTag: { fontSize: 9, color: COLORS.primary },

    outfitRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 6 },
    outfitLabel: { fontSize: 10, fontWeight: '700', color: COLORS.textPrimary },
    outfitReason: { fontSize: 9, color: COLORS.textSecondary, lineHeight: 13 },

    trendRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    trendRank: { fontSize: 10, fontWeight: '800', color: COLORS.primary, width: 12 },
    trendTag: { fontSize: 10, fontWeight: '700', color: COLORS.textPrimary },
    trendCount: { fontSize: 9, color: COLORS.textSecondary },

    comingSoon: { marginHorizontal: 16, marginTop: 16, padding: 20, backgroundColor: COLORS.surface, borderRadius: 16, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, gap: 4 },
    comingSoonText: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
    comingSoonSub: { fontSize: 12, color: COLORS.textSecondary },
});

import React, { useEffect, useRef, useState } from 'react';
import {
    View, Text, TouchableOpacity, StyleSheet,
    Animated, Dimensions, TouchableWithoutFeedback, Alert, Switch, Modal, ScrollView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMenu } from '../context/MenuContext';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';

const { width: W } = Dimensions.get('window');
const DRAWER_W = W * 0.72;

// 로그인 필요 메뉴
const AUTH_MENU_ITEMS = [
    { key: 'mypage', emoji: '👤', label: '마이페이지', screen: 'MyPage' },
    { key: 'community', emoji: '👥', label: '커뮤니티 관리', screen: 'CommunityManage' },
    { key: 'preftest', emoji: '🎨', label: '선호도 테스트', screen: null, action: 'preftest' },
    { key: 'calendar', emoji: '📅', label: '착장 캘린더', screen: 'CalendarScreen' },
    { key: 'stats', emoji: '📊', label: '옷장 통계', screen: 'StatsScreen' },
];

// 공통 메뉴
const COMMON_MENU_ITEMS = [
    { key: 'settings', emoji: '⚙️', label: '설정', action: 'settings' },
];

// ── 설정 모달 ──────────────────────────────────────
function SettingsModal({ visible, onClose }) {
    const { isDark, toggleTheme, colors } = useTheme();
    const [pushNotif, setPushNotif] = useState(true);
    const [autoSave, setAutoSave] = useState(true);
    const [showWorn, setShowWorn] = useState(true);

    const sStyles = getSStyles(colors);

    const rows = [
        { key: 'dark', label: '다크 모드', sub: '앱 전체 어두운 테마 적용', value: isDark, onChange: toggleTheme, icon: '🌙' },
        { key: 'push', label: '푸시 알림', sub: '댓글, 팔로우 등 알림 수신', value: pushNotif, onChange: setPushNotif, icon: '🔔' },
        { key: 'auto', label: '자동 저장', sub: '착장 기록 자동 백업 (임시)', value: autoSave, onChange: setAutoSave, icon: '💾' },
        { key: 'worn', label: '착용 횟수 표시', sub: '옷장에서 착용 횟수 배지 표시', value: showWorn, onChange: setShowWorn, icon: '🔢' },
    ];

    return (
        <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
            <View style={sStyles.container}>
                <View style={sStyles.header}>
                    <Text style={sStyles.title}>⚙️ 설정</Text>
                    <TouchableOpacity onPress={onClose} style={sStyles.closeBtn}>
                        <Text style={sStyles.closeText}>✕</Text>
                    </TouchableOpacity>
                </View>
                <ScrollView contentContainerStyle={{ padding: 20, gap: 12 }}>
                    {rows.map(row => (
                        <View key={row.key} style={sStyles.row}>
                            <View style={sStyles.rowIcon}>
                                <Text style={{ fontSize: 20 }}>{row.icon}</Text>
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={sStyles.rowLabel}>{row.label}</Text>
                                <Text style={sStyles.rowSub}>{row.sub}</Text>
                            </View>
                            <Switch
                                value={row.value}
                                onValueChange={row.onChange}
                                trackColor={{ false: colors.border, true: colors.primary + '88' }}
                                thumbColor={row.value ? colors.primary : '#f0f0f0'}
                            />
                        </View>
                    ))}

                    <View style={sStyles.section}>
                        <Text style={sStyles.sectionLabel}>계정</Text>
                    </View>
                    <TouchableOpacity style={sStyles.linkRow} onPress={() => Alert.alert('개인정보 처리방침', '추후 제공 예정입니다.')}>
                        <Text style={sStyles.linkLabel}>개인정보 처리방침</Text>
                        <Text style={sStyles.linkArrow}>›</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={sStyles.linkRow} onPress={() => Alert.alert('버전 정보', 'SmartCloset v1.0.0 (Beta)')}>
                        <Text style={sStyles.linkLabel}>앱 버전</Text>
                        <Text style={sStyles.linkArrow}>v1.0.0</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={sStyles.linkRow} onPress={() => Alert.alert('캐시 삭제', '캐시가 삭제되었습니다.')}>
                        <Text style={[sStyles.linkLabel, { color: '#EF4444' }]}>캐시 삭제</Text>
                        <Text style={sStyles.linkArrow}>›</Text>
                    </TouchableOpacity>
                </ScrollView>
            </View>
        </Modal>
    );
}

export default function DrawerMenu() {
    const { isMenuOpen, closeMenu, navigateTo } = useMenu();
    const { isLoggedIn, user, login, logout } = useAuth();
    const { colors } = useTheme();
    const insets = useSafeAreaInsets();
    const slide = useRef(new Animated.Value(DRAWER_W)).current;
    const overlay = useRef(new Animated.Value(0)).current;
    const [showSettings, setShowSettings] = useState(false);

    const styles = getStyles(colors);

    useEffect(() => {
        Animated.parallel([
            Animated.timing(slide, { toValue: isMenuOpen ? 0 : DRAWER_W, duration: 260, useNativeDriver: true }),
            Animated.timing(overlay, { toValue: isMenuOpen ? 1 : 0, duration: 260, useNativeDriver: true }),
        ]).start();
    }, [isMenuOpen]);

    const handleMenuPress = (item) => {
        if (item.action === 'settings') {
            closeMenu();
            setShowSettings(true);
            return;
        }
        if (item.action === 'preftest') {
            closeMenu();
            Alert.alert('선호도 테스트', '나만의 스타일을 찾아보세요!\n(기능 준비 중입니다 🎨)');
            return;
        }
        closeMenu();
        if (item.screen) navigateTo(item.screen);
    };

    const handleLogout = () => {
        closeMenu();
        Alert.alert('로그아웃', '정말 로그아웃 하시겠습니까?', [
            { text: '취소', style: 'cancel' },
            { text: '로그아웃', style: 'destructive', onPress: logout },
        ]);
    };

    const handleLoginPress = () => {
        closeMenu();
        navigateTo('Login');
    };

    return (
        <>
            <View style={StyleSheet.absoluteFillObject} pointerEvents={isMenuOpen ? 'box-none' : 'none'}>
                {/* 어두운 배경 오버레이 */}
                <TouchableWithoutFeedback onPress={closeMenu}>
                    <Animated.View style={[styles.overlay, { opacity: overlay }]} />
                </TouchableWithoutFeedback>

                {/* 슬라이드 드로어 */}
                <Animated.View style={[styles.drawer, { transform: [{ translateX: slide }] }]}>
                    <View style={[styles.inner, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 16 }]}>

                        {/* 헤더 */}
                        <View style={styles.header}>
                            <View style={styles.avatar}>
                                <Text style={{ fontSize: 32 }}>{isLoggedIn ? '😊' : '👤'}</Text>
                            </View>
                            {isLoggedIn ? (
                                <>
                                    <Text style={styles.headerTitle}>{user?.name ?? '스마트 옷장 유저'}</Text>
                                    <Text style={styles.headerSub}>{user?.email ?? '로그인됨'}</Text>
                                </>
                            ) : (
                                <>
                                    <Text style={styles.headerTitle}>스마트 옷장</Text>
                                    <Text style={styles.headerSub}>나만의 디지털 옷장</Text>
                                </>
                            )}
                        </View>

                        {/* 로그인 버튼 (비로그인 시) */}
                        {!isLoggedIn && (
                            <TouchableOpacity style={styles.loginBtn} onPress={handleLoginPress} activeOpacity={0.8}>
                                <Text style={styles.loginBtnText}>🔑  로그인 / 회원가입</Text>
                            </TouchableOpacity>
                        )}

                        {/* ⚠️ [DEV ONLY] 임시 개발용 로그인 버튼 */}
                        {__DEV__ && !isLoggedIn && (
                            <TouchableOpacity
                                style={styles.devLoginBtn}
                                onPress={() => {
                                    closeMenu();
                                    login({ name: '개발자 계정', email: 'dev@smartcloset.local', prefTestDone: true });
                                }}
                                activeOpacity={0.8}
                            >
                                <Text style={styles.devLoginBtnText}>🛠️  [DEV] 임시 로그인</Text>
                            </TouchableOpacity>
                        )}

                        <View style={styles.divider} />

                        {/* 로그인 사용자 전용 메뉴 */}
                        {isLoggedIn && AUTH_MENU_ITEMS.map(item => (
                            <TouchableOpacity
                                key={item.key}
                                style={styles.menuItem}
                                onPress={() => handleMenuPress(item)}
                                activeOpacity={0.7}
                            >
                                <Text style={styles.menuEmoji}>{item.emoji}</Text>
                                <Text style={styles.menuLabel}>{item.label}</Text>
                                {item.action === 'preftest' && (
                                    <View style={styles.newBadge}><Text style={styles.newBadgeText}>NEW</Text></View>
                                )}
                            </TouchableOpacity>
                        ))}

                        {/* 공통 메뉴 */}
                        {COMMON_MENU_ITEMS.map(item => (
                            <TouchableOpacity
                                key={item.key}
                                style={styles.menuItem}
                                onPress={() => handleMenuPress(item)}
                                activeOpacity={0.7}
                            >
                                <Text style={styles.menuEmoji}>{item.emoji}</Text>
                                <Text style={styles.menuLabel}>{item.label}</Text>
                            </TouchableOpacity>
                        ))}

                        {/* 로그아웃 */}
                        {isLoggedIn && (
                            <>
                                <View style={styles.divider} />
                                <TouchableOpacity style={styles.menuItem} onPress={handleLogout} activeOpacity={0.7}>
                                    <Text style={styles.menuEmoji}>🚪</Text>
                                    <Text style={[styles.menuLabel, styles.logoutLabel]}>로그아웃</Text>
                                </TouchableOpacity>
                            </>
                        )}
                    </View>
                </Animated.View>
            </View>

            {/* 설정 모달 */}
            <SettingsModal visible={showSettings} onClose={() => setShowSettings(false)} />
        </>
    );
}

const getStyles = (colors) => StyleSheet.create({
    overlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.45)',
    },
    drawer: {
        position: 'absolute',
        top: 0, right: 0, bottom: 0,
        width: DRAWER_W,
        backgroundColor: colors.surface,
        shadowColor: '#000',
        shadowOffset: { width: -3, height: 0 },
        shadowOpacity: 0.18,
        shadowRadius: 14,
        elevation: 24,
    },
    inner: { flex: 1 },
    header: { paddingHorizontal: 24, paddingBottom: 16 },
    avatar: {
        width: 60, height: 60, borderRadius: 30,
        backgroundColor: colors.primaryLight + '55',
        alignItems: 'center', justifyContent: 'center',
        marginBottom: 12,
    },
    headerTitle: { fontSize: 18, fontWeight: '700', color: colors.textPrimary },
    headerSub: { fontSize: 13, color: colors.textSecondary, marginTop: 4 },
    loginBtn: {
        marginHorizontal: 24, marginBottom: 12,
        backgroundColor: colors.primary, borderRadius: 10,
        paddingVertical: 12, alignItems: 'center',
    },
    loginBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
    devLoginBtn: {
        marginHorizontal: 24, marginBottom: 8,
        borderWidth: 1.5, borderColor: '#f57c00', borderStyle: 'dashed',
        borderRadius: 10, paddingVertical: 10, alignItems: 'center',
        backgroundColor: 'rgba(245,124,0,0.07)',
    },
    devLoginBtnText: { color: '#f57c00', fontWeight: '700', fontSize: 13 },
    divider: { height: 1, backgroundColor: colors.border, marginHorizontal: 24, marginVertical: 8 },
    menuItem: {
        flexDirection: 'row', alignItems: 'center',
        gap: 14, paddingVertical: 15, paddingHorizontal: 24,
    },
    menuEmoji: { fontSize: 20 },
    menuLabel: { fontSize: 15, fontWeight: '500', color: colors.textPrimary, flex: 1 },
    logoutLabel: { color: '#e53935' },
    newBadge: { backgroundColor: colors.primary, borderRadius: 8, paddingHorizontal: 7, paddingVertical: 2 },
    newBadgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },
});

const getSStyles = (colors) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    header: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 20, paddingVertical: 16,
        backgroundColor: colors.surface, borderBottomWidth: 1, borderBottomColor: colors.border,
    },
    title: { fontSize: 18, fontWeight: '800', color: colors.textPrimary },
    closeBtn: { padding: 8 },
    closeText: { fontSize: 18, color: colors.textSecondary },
    row: {
        flexDirection: 'row', alignItems: 'center', gap: 14,
        backgroundColor: colors.surface, borderRadius: 14,
        padding: 14, borderWidth: 1, borderColor: colors.border,
    },
    rowIcon: {
        width: 40, height: 40, borderRadius: 12,
        backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center',
    },
    rowLabel: { fontSize: 15, fontWeight: '600', color: colors.textPrimary },
    rowSub: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
    section: { marginTop: 8 },
    sectionLabel: { fontSize: 13, fontWeight: '700', color: colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5 },
    linkRow: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        backgroundColor: colors.surface, borderRadius: 12,
        paddingHorizontal: 16, paddingVertical: 14,
        borderWidth: 1, borderColor: colors.border,
    },
    linkLabel: { fontSize: 14, fontWeight: '500', color: colors.textPrimary },
    linkArrow: { fontSize: 14, color: colors.textSecondary },
});

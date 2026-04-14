import React, { useRef, useState, useCallback, useEffect } from 'react';
import {
    View, TouchableOpacity, StyleSheet, Text, PanResponder, Animated,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMenu } from '../context/MenuContext';
import { useTheme } from '../context/ThemeContext';
import { Modal } from 'react-native';

const FAB = 76;
const R = FAB / 2;
const PILL_H = 56;
const PILL_W = 80;

// BG와 GLOW는 colors 테마에서 참조할 것이므로 상수로 두지 않거나 함수 내에서 계산
// 수평 임계값 / 수직 임계값을 분리해서 아래 스와이프 감도 향상

// 수평 임계값 / 수직 임계값을 분리해서 아래 스와이프 감도 향상
const H_THRESHOLD = 28;  // 좌우
const V_THRESHOLD = 22;  // 상하

// 방향 판별: Math.atan2를 이용하여 Y자 형태에 정확히 대응
// 주의: Y축은 아래쪽이 +이므로, 화면 기준으로는 dy가 그대로 들어감.
const getDir = (dx, dy) => {
    // 15px 이상 이동했을 때만 방향 인식
    if (Math.sqrt(dx * dx + dy * dy) < 20) return null;

    // atan2(y, x): 반환 범위 -PI ~ PI
    const angleBase = Math.atan2(dy, dx);
    const degBase = angleBase * (180 / Math.PI);
    // 0~360 각도로 변환
    let deg = degBase < 0 ? degBase + 360 : degBase;

    // 90(하단직각) ~ 210 ~ 330 ~ 90 (315도 회전된 것에서 다시 Y형태로:
    // 상단부: 홈 (210도 ~ 330도)
    // 우하단부: 카메라 (330도 ~ 90도)
    // 좌하단부: 옷장 (90도 ~ 210도)
    
    // Y축이 역전되어 있으므로(화면에서는 아래가 +), 
    // 실제 atan2 각도는:
    if (deg >= 210 && deg < 330) return 'up';      // 실제로는 위쪽
    if (deg >= 90 && deg < 210) return 'left';     // 왼쪽 아래
    return 'right';                                // 330~360, 0~90: 오른쪽 아래
};

// 분할선: 정방향 Y 형태 (가운데 선 깔끔하게)
const DIV_CSS = [90, 210, 330];

function DivLine({ cssDeg, lineCol, styles }) {
    const rad = cssDeg * Math.PI / 180;
    const mx = R + (R / 2) * Math.cos(rad);
    const my = R + (R / 2) * Math.sin(rad);
    return (
        <View
            pointerEvents="none"
            style={[styles.divLine, {
                left: mx - 0.75,
                top: my - R / 2,
                transform: [{ rotate: `${cssDeg - 90}deg` }],
                backgroundColor: lineCol || 'rgba(255,255,255,0.42)'
            }]}
        />
    );
}

// 각 섹터 이모지 — active 시 scale + 약간 중심 쪽으로 이동
// 섹터 중앙각(CSS): 0→120°=330°(📷), 120→240°=90°(🏠), 240→360°=210°(👗)
function EmojiAt({ cssDeg, emoji, active, styles }) {
    const rad = cssDeg * Math.PI / 180;
    // active면: 섹터 바깥으로 밀어 "파이가 튀어나온" 느낌
    const er = active ? R * 0.52 : R * 0.57;
    const sc = active ? 1.7 : 1.0;
    return (
        <View
            pointerEvents="none"
            style={[styles.emojiWrap, {
                left: R + er * Math.cos(rad) - 14,
                top: R + er * Math.sin(rad) - 14,
                transform: [{ scale: sc }],
            }]}
        >
            <Text style={styles.fabEmoji}>{emoji}</Text>
        </View>
    );
}

import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';

function CameraModal({ visible, onClose, navigation, colors }) {
    const [step, setStep] = useState(0); // 0: select type, 1: select source
    const [uploadType, setUploadType] = useState(''); // 'person' | 'clothes'

    // reset when visible changes
    useEffect(() => {
        if (visible) setStep(0);
    }, [visible]);

    const openCamera = async () => {
        const { status } = await ImagePicker.requestCameraPermissionsAsync();
        if (status !== 'granted') {
            Alert.alert('권한 필요', '카메라 권한이 필요합니다.');
            return;
        }
        let result = await ImagePicker.launchCameraAsync({
            mediaTypes: 'images',
            allowsEditing: true,
            aspect: [1, 1],
            quality: 1,
        });
        if (!result.canceled) {
            onClose();
            navigation.navigate('AddClothDetail', { imageUri: result.assets[0].uri, uploadType });
        }
    };

    const openGallery = async () => {
        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: 'images',
            allowsEditing: true,
            aspect: [1, 1],
            quality: 1,
        });
        if (!result.canceled) {
            onClose();
            navigation.navigate('AddClothDetail', { imageUri: result.assets[0].uri, uploadType });
        }
    };

    const camStyles = getCamStyles(colors);

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <View style={camStyles.overlay}>
                <View style={camStyles.card}>
                    <View style={camStyles.header}>
                        <Text style={camStyles.title}>📸 옷장 추가</Text>
                        <TouchableOpacity onPress={onClose} style={camStyles.closeBtn}>
                            <Text style={camStyles.closeText}>✕</Text>
                        </TouchableOpacity>
                    </View>
                    
                    {step === 0 && (
                        <View>
                            <Text style={camStyles.desc}>어떤 옷을 제출하시나요?</Text>
                            <View style={{ flexDirection: 'row', gap: 12, marginTop: 10 }}>
                                <TouchableOpacity 
                                    style={[camStyles.actionBtn, { flex: 1, flexDirection: 'column', alignItems: 'center', paddingVertical: 20 }]} 
                                    onPress={() => { setUploadType('person'); setStep(1); }} 
                                    activeOpacity={0.8}
                                >
                                    <Text style={{ fontSize: 40, marginBottom: 8 }}>🧍</Text>
                                    <Text style={[camStyles.actionText, { textAlign: 'center' }]}>사람이 입고 있는 옷</Text>
                                </TouchableOpacity>
                                <TouchableOpacity 
                                    style={[camStyles.actionBtn, { flex: 1, flexDirection: 'column', alignItems: 'center', paddingVertical: 20 }]} 
                                    onPress={() => { setUploadType('clothes'); setStep(1); }} 
                                    activeOpacity={0.8}
                                >
                                    <Text style={{ fontSize: 40, marginBottom: 8 }}>👕</Text>
                                    <Text style={[camStyles.actionText, { textAlign: 'center' }]}>옷만 (단품/코디)</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    )}

                    {step === 1 && (
                        <View>
                            <Text style={camStyles.desc}>
                                {uploadType === 'person' ? '사람이 입고 있는 옷을 분석합니다.' : '옷 사진을 분석합니다.'} {'\n'}
                                사진을 먼저 선택해주세요!
                            </Text>
                            <TouchableOpacity style={camStyles.actionBtn} onPress={openCamera} activeOpacity={0.8}>
                                <Text style={camStyles.actionEmoji}>📷</Text>
                                <Text style={camStyles.actionText}>사진 촬영</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={[camStyles.actionBtn, { marginTop: 10 }]} onPress={openGallery} activeOpacity={0.8}>
                                <Text style={camStyles.actionEmoji}>🖼️</Text>
                                <Text style={camStyles.actionText}>갤러리에서 선택</Text>
                            </TouchableOpacity>
                            <TouchableOpacity 
                                style={{ marginTop: 16, alignItems: 'center' }} 
                                onPress={() => setStep(0)}
                            >
                                <Text style={{ color: colors.textSecondary, fontSize: 13, textDecorationLine: 'underline' }}>
                                    이전 단계로
                                </Text>
                            </TouchableOpacity>
                        </View>
                    )}
                </View>
            </View>
        </Modal>
    );
}

export default function CustomTabBar({ state, navigation }) {
    const insets = useSafeAreaInsets();
    const safeBottom = Math.max(insets.bottom, 8);
    const { openMenu } = useMenu();
    const { colors, isDark } = useTheme();
    const styles = getStyles(colors);

    // 버튼 이동 없음 — scale만 유지 (살짝 팝)
    const fabScale = useRef(new Animated.Value(1)).current;
    const labelAlpha = useRef(new Animated.Value(0)).current;

    const [activeDir, setActiveDir] = useState(null);
    const [showCam, setShowCam] = useState(false); // 카메라 모의 모달 상태
    
    const isPressed = useRef(false);
    const didMove = useRef(false);
    const activeDirRef = useRef(null); // 비동기 state 대신 ref로 방향 추적

    const isFocused = (name) => state.routes[state.index]?.name === name;

    const goTo = useCallback((name) => {
        const route = state.routes.find(r => r.name === name);
        if (!route) return;
        const ev = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
        if (!isFocused(name) && !ev.defaultPrevented) navigation.navigate(name);
    }, [state, navigation]);

    const resetFab = useCallback((then) => {
        fabScale.stopAnimation();
        labelAlpha.stopAnimation();
        
        Animated.parallel([
            Animated.spring(fabScale, { toValue: 1, useNativeDriver: true, friction: 7, tension: 200 }),
            Animated.timing(labelAlpha, { toValue: 0, duration: 100, useNativeDriver: true }),
        ]).start();

        setActiveDir(null);
        activeDirRef.current = null;
        isPressed.current = false;
        didMove.current = false;
        
        // 이동 등을 보장하기 위해 즉각 실행
        if (then) then();
    }, []);

    const pan = useRef(PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 5 || Math.abs(g.dy) > 5,
        onShouldBlockNativeResponder: () => false,

        onPanResponderGrant: () => {
            isPressed.current = true;
            didMove.current = false;
            fabScale.stopAnimation();
            Animated.spring(fabScale, { toValue: 1.08, useNativeDriver: true, friction: 5, tension: 400 }).start();
        },

        onPanResponderMove: (_, g) => {
            didMove.current = true;
            const dir = getDir(g.dx, g.dy);
            if (dir !== activeDirRef.current) {
                activeDirRef.current = dir;
                setActiveDir(dir);
                Animated.timing(labelAlpha, { toValue: dir ? 1 : 0, duration: 130, useNativeDriver: true }).start();
            }
        },

        onPanResponderRelease: (_, g) => {
            // isPressed 확인을 생략하거나, 방향에 맞게 즉시 처리
            const dir = getDir(g.dx, g.dy);
            const wasTap = !didMove.current;
            
            if (wasTap || !dir) {
                resetFab(() => goTo('Closet'));
            } else if (dir === 'left') {
                resetFab(() => goTo('Closet'));
            } else if (dir === 'right') {
                resetFab(() => setShowCam(true));
            } else if (dir === 'up') {
                resetFab(() => navigation.navigate('Home'));
            } else {
                resetFab();
            }
        },

        onPanResponderTerminate: () => resetFab(),
    })).current;

    const pillTop = (FAB - PILL_H) / 2;
    // up 방향 추가
    const BG_GLOW = { left: colors.primaryDark, right: colors.primaryDark, up: colors.primaryDark };
    const bgColor = activeDir ? BG_GLOW[activeDir] : colors.primary;

    const DIR_INFO = {
        left: { emoji: '👗', label: '옷장', tx: -(FAB + 24), ty: 0 },
        right: { emoji: '📷', label: '카메라', tx: FAB + 24, ty: 0 },
        up: { emoji: '🏠', label: '홈', tx: 0, ty: -(FAB + 6) },
    };
    const dirInfo = activeDir ? DIR_INFO[activeDir] : null;

    return (
        <View style={{ height: FAB + 24 + safeBottom, width: '100%', alignItems: 'center' }}>
            <View style={styles.bump} />

            {/* 커뮤니티 */}
            <TouchableOpacity
                style={[styles.pill, {
                    top: pillTop, left: 16,
                    backgroundColor: isFocused('Community') ? colors.primary : (isDark ? 'rgba(255,255,255,0.1)' : 'rgba(108,99,255,0.13)'),
                }]}
                onPress={() => goTo('Community')}
                activeOpacity={0.75}
            >
                <View style={styles.cbWrap}>
                    <View style={[styles.cbBox, { backgroundColor: isFocused('Community') ? '#fff' : colors.primary }]}>
                        {[0, 1, 2].map(i => (
                            <View key={i} style={[styles.cbDot, { backgroundColor: isFocused('Community') ? colors.primary : '#fff' }]} />
                        ))}
                    </View>
                    <View style={[styles.cbTail, { borderTopColor: isFocused('Community') ? '#fff' : colors.primary }]} />
                </View>
                <Text style={[styles.pillLabel, { color: isFocused('Community') ? '#fff' : (isDark ? colors.textPrimary : colors.primary) }]}>커뮤니티</Text>
            </TouchableOpacity>

            {/* FAB — 이동 없음, scale만 */}
            <Animated.View
                style={[styles.fabWrap, { transform: [{ scale: fabScale }], shadowColor: colors.primary }]}
                {...pan.panHandlers}
            >
                <View style={[styles.fabCircle, { backgroundColor: bgColor }]}>
                    {DIV_CSS.map(deg => <DivLine key={deg} cssDeg={deg} lineCol={isDark ? 'rgba(255,255,255,0.2)' : 'rgba(255,255,255,0.42)'} styles={styles} />)}
                    {/* 섹터 중심각 맞춰서 이모지 배치 */}
                    <EmojiAt cssDeg={30} emoji="📷" active={activeDir === 'right'} styles={styles} />
                    <EmojiAt cssDeg={270} emoji="🏠" active={activeDir === 'up'} styles={styles} />
                    <EmojiAt cssDeg={150} emoji="👗" active={activeDir === 'left'} styles={styles} />
                </View>

                {dirInfo && (
                    <Animated.View
                        pointerEvents="none"
                        style={[styles.dirLabel, {
                            opacity: labelAlpha,
                            transform: [{ translateX: dirInfo.tx }, { translateY: dirInfo.ty }],
                        }]}
                    >
                        <Text style={styles.dirEmoji}>{dirInfo.emoji}</Text>
                        <Text style={styles.dirText}>{dirInfo.label}</Text>
                    </Animated.View>
                )}
            </Animated.View>

            {/* 메뉴 */}
            <TouchableOpacity
                style={[styles.pill, { top: pillTop, right: 16, backgroundColor: isDark ? 'rgba(255,255,255,0.1)' : 'rgba(108,99,255,0.13)' }]}
                onPress={openMenu}
                activeOpacity={0.75}
            >
                <Text style={[styles.pillEmoji, { color: isDark ? '#fff' : '#000' }]}>☰</Text>
                <Text style={[styles.pillLabel, { color: isDark ? colors.textPrimary : colors.primary }]}>메뉴</Text>
            </TouchableOpacity>

            <CameraModal visible={showCam} onClose={() => setShowCam(false)} navigation={navigation} colors={colors} />
        </View>
    );
}

const getStyles = (colors) => StyleSheet.create({
    bump: {
        position: 'absolute', alignSelf: 'center', top: -8,
        width: FAB + 16, height: FAB + 16, borderRadius: (FAB + 16) / 2,
        backgroundColor: '#fff', elevation: 12,
        shadowColor: '#000', shadowOffset: { width: 0, height: -2 },
        shadowOpacity: 0.07, shadowRadius: 6,
    },
    fabWrap: {
        position: 'absolute', alignSelf: 'center', top: 0,
        width: FAB, height: FAB, borderRadius: R,
        shadowColor: colors.primary, shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.5, shadowRadius: 12, elevation: 18,
    },
    fabCircle: {
        width: FAB, height: FAB, borderRadius: R, overflow: 'hidden',
    },
    divLine: {
        position: 'absolute', width: 1.5, height: R,
        backgroundColor: 'rgba(255,255,255,0.42)',
    },
    emojiWrap: {
        position: 'absolute', width: 28, height: 28,
        alignItems: 'center', justifyContent: 'center',
    },
    fabEmoji: { fontSize: 14, lineHeight: 22 },
    dirLabel: {
        position: 'absolute', top: (FAB - 30) / 2, alignSelf: 'center',
        flexDirection: 'row', alignItems: 'center', gap: 4,
        backgroundColor: 'rgba(15,10,50,0.82)', borderRadius: 20,
        paddingHorizontal: 10, paddingVertical: 5,
        minWidth: 64, justifyContent: 'center',
    },
    dirEmoji: { fontSize: 13 },
    dirText: { color: '#fff', fontWeight: '700', fontSize: 12 },
    pill: {
        position: 'absolute', width: PILL_W, height: PILL_H,
        borderRadius: 14, alignItems: 'center', justifyContent: 'center', gap: 4,
    },
    pillEmoji: { fontSize: 18 },
    pillLabel: { fontSize: 10, fontWeight: '700' },
    cbWrap: { alignItems: 'flex-start' },
    cbBox: {
        width: 28, height: 20, borderRadius: 5,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 3,
    },
    cbDot: { width: 4, height: 4, borderRadius: 2 },
    cbTail: {
        width: 0, height: 0,
        borderLeftWidth: 5, borderRightWidth: 5, borderTopWidth: 5,
        borderLeftColor: 'transparent', borderRightColor: 'transparent',
        marginLeft: 6,
    },
});

const getCamStyles = (colors) => StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    card: { backgroundColor: colors.surface, borderRadius: 20, padding: 20, width: '100%', elevation: 5 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    title: { fontSize: 18, fontWeight: '800', color: colors.textPrimary },
    closeBtn: { padding: 4 },
    closeText: { fontSize: 16, color: colors.textSecondary },
    desc: { fontSize: 13, color: colors.textSecondary, marginBottom: 20, lineHeight: 18 },
    actionBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.background, padding: 16, borderRadius: 14, gap: 12 },
    actionEmoji: { fontSize: 24 },
    actionText: { fontSize: 15, fontWeight: '700', color: colors.textPrimary },
    loadingTitle: { fontSize: 16, fontWeight: '800', color: colors.primary, marginBottom: 6 },
    loadingSub: { fontSize: 12, color: colors.textSecondary },
    successTitle: { fontSize: 18, fontWeight: '800', color: colors.textPrimary, marginBottom: 6 },
    successSub: { fontSize: 14, color: colors.primary, fontWeight: '700', marginBottom: 24 },
    finishBtn: { backgroundColor: colors.primary, width: '100%', paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
    finishBtnText: { color: '#fff', fontSize: 15, fontWeight: '700' },
});

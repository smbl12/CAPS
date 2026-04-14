import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, ScrollView,
    Dimensions, Animated, FlatList, Modal, TextInput, Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../../constants/colors';
import { useCalendar } from '../../context/CalendarContext';
import { ALL_CLOTHES, CLOTH_COLORS, PART_KEYS } from '../../data/dummyData';

const { width: W } = Dimensions.get('window');
const GAP = 10;
const COLS = 3;
const TILE = (W - 32 - GAP * (COLS - 1)) / COLS;

// ── 데이터 정의 ─────────────────────────────────────

// 대분류 필터
const TOP_FILTERS = [
    { key: 'part', label: '옷 부위' },
    { key: 'season', label: '계절' },
    { key: 'color', label: '색상' },
    { key: 'style', label: '스타일' },
    { key: 'brand', label: '브랜드' },
];

// 소분류 상세 필터
const SUB_FILTERS = {
    part: [
        { key: 'all', emoji: '👔', label: '전체' },
        { key: 'hat', emoji: '🧢', label: '모자' },
        { key: 'top', emoji: '👕', label: '상의' },
        { key: 'outer', emoji: '🧥', label: '아우터' },
        { key: 'bottom', emoji: '👖', label: '하의' },
        { key: 'dress', emoji: '👗', label: '원피스' },
        { key: 'shoes', emoji: '👟', label: '신발' },
        { key: 'socks', emoji: '🧦', label: '양말' },
        { key: 'bag', emoji: '👜', label: '가방' },
        { key: 'accessory', emoji: '💍', label: '악세서리' },
        { key: 'belt', emoji: '👔', label: '벨트' },
        { key: 'underwear', emoji: '🩱', label: '이너' },
    ],
    season: [
        { key: 'all', emoji: '🌀', label: '전체' },
        { key: 'spring', emoji: '🌸', label: '봄' },
        { key: 'summer', emoji: '☀️', label: '여름' },
        { key: 'fall', emoji: '🍂', label: '가을' },
        { key: 'winter', emoji: '❄️', label: '겨울' },
        { key: 'all4', emoji: '4️⃣', label: '사계절' },
    ],
    color: [
        { key: 'all', emoji: '🎨', label: '전체' },
        { key: 'white', emoji: '🤍', label: '흰색' },
        { key: 'black', emoji: '🖤', label: '검정' },
        { key: 'gray', emoji: '🩶', label: '회색' },
        { key: 'beige', emoji: '🟤', label: '베이지' },
        { key: 'navy', emoji: '💙', label: '네이비' },
        { key: 'blue', emoji: '🔵', label: '파랑' },
        { key: 'green', emoji: '💚', label: '초록' },
        { key: 'red', emoji: '❤️', label: '빨강' },
        { key: 'pink', emoji: '🩷', label: '핑크' },
        { key: 'yellow', emoji: '💛', label: '노랑' },
        { key: 'purple', emoji: '💜', label: '보라' },
        { key: 'pattern', emoji: '🟫', label: '패턴' },
    ],
    style: [
        { key: 'all', emoji: '✨', label: '전체' },
        { key: 'casual', emoji: '😊', label: '캐주얼' },
        { key: 'formal', emoji: '💼', label: '포멀' },
        { key: 'street', emoji: '🛹', label: '스트릿' },
        { key: 'minimal', emoji: '⬜', label: '미니멀' },
        { key: 'sporty', emoji: '🏃', label: '스포티' },
        { key: 'vintage', emoji: '📻', label: '빈티지' },
        { key: 'femme', emoji: '🌹', label: '페미닌' },
    ],
    brand: [
        { key: 'all', emoji: '🏷️', label: '전체' },
        { key: 'zara', emoji: '🟡', label: 'ZARA' },
        { key: 'hm', emoji: '🔴', label: 'H&M' },
        { key: 'nike', emoji: '✔️', label: 'NIKE' },
        { key: 'adidas', emoji: '3️⃣', label: 'Adidas' },
        { key: 'uniqlo', emoji: '🔵', label: 'UNIQLO' },
        { key: 'musinsa', emoji: '⬛', label: '무신사' },
        { key: 'ck', emoji: '🏷️', label: 'CK' },
    ],
};

const SORT_OPTIONS = [
    { key: 'recent_worn', label: '최근 입은 순' },
    { key: 'most_worn', label: '많이 입은 순' },
    { key: 'favorites', label: '선호 순' },
    { key: 'recent_add', label: '최근 추가 순' },
];

const PAGE_SIZE = 15;

function FilterBar({ activeSub, onSubChange, activeTop, onTopChange }) {
    const subAnim = useRef(new Animated.Value(0)).current;
    const subScrollRef = useRef(null);

    const handleTop = (key) => {
        const same = activeTop === key;
        const nextOpen = !same;
        onTopChange(same ? null : key);
        subScrollRef.current?.scrollTo({ x: 0, animated: false });
        Animated.timing(subAnim, {
            toValue: nextOpen ? 1 : 0,
            duration: 200,
            useNativeDriver: false,
        }).start();
    };

    const subH = subAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 68] });
    const subOptions = activeTop ? SUB_FILTERS[activeTop] : SUB_FILTERS.part;
    const currentSubKey = activeSub[activeTop ?? 'part'] ?? 'all';

    return (
        <View style={fStyles.container}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={fStyles.topBar} contentContainerStyle={fStyles.topBarContent}>
                <TouchableOpacity style={fStyles.clearBtn} onPress={() => { onTopChange(null); onSubChange('part', 'all'); }} activeOpacity={0.7}>
                    <Text style={fStyles.clearBtnText}>초기화 ↺</Text>
                </TouchableOpacity>
                {TOP_FILTERS.map(f => {
                    const active = activeTop === f.key;
                    const hasFilter = activeSub[f.key] && activeSub[f.key] !== 'all';
                    return (
                        <TouchableOpacity key={f.key} style={[fStyles.topChip, active && fStyles.topChipActive, hasFilter && !active && fStyles.topChipFiltered]} onPress={() => handleTop(f.key)} activeOpacity={0.7}>
                            <Text style={[fStyles.topChipText, (active || hasFilter) && { color: '#fff' }]}>{f.label} ▾</Text>
                        </TouchableOpacity>
                    );
                })}
            </ScrollView>
            <Animated.View style={[{ overflow: 'hidden' }, { height: subH }]}>
                <ScrollView ref={subScrollRef} horizontal showsHorizontalScrollIndicator={false} style={fStyles.subBar} contentContainerStyle={fStyles.subBarContent}>
                    {subOptions.map(sub => {
                        const active = currentSubKey === sub.key;
                        return (
                            <TouchableOpacity key={sub.key} style={[fStyles.subChip, active && fStyles.subChipActive]} onPress={() => onSubChange(activeTop ?? 'part', sub.key)} activeOpacity={0.7}>
                                <Text style={fStyles.subEmoji}>{sub.emoji}</Text>
                                <Text style={[fStyles.subLabel, active && fStyles.subLabelActive]}>{sub.label}</Text>
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>
            </Animated.View>
        </View>
    );
}

function ClothDetailModal({ item, visible, onClose }) {
    if (!item) return null;
    const dateStr = new Date(item.lastWorn).toLocaleDateString();
    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <View style={cdStyles.overlay}>
                <TouchableOpacity style={StyleSheet.absoluteFillObject} onPress={onClose} activeOpacity={1} />
                <View style={cdStyles.card}>
                    <View style={cdStyles.header}>
                        <Text style={cdStyles.title}>옷 상세정보</Text>
                        <TouchableOpacity onPress={onClose} style={cdStyles.closeBtn}>
                            <Text style={cdStyles.closeText}>✕</Text>
                        </TouchableOpacity>
                    </View>
                    <View style={[cdStyles.imgWrap, { backgroundColor: item.color }]}>
                        <Text style={{ fontSize: 72 }}>{item.emoji}</Text>
                    </View>
                    <View style={cdStyles.infoRow}>
                        <Text style={cdStyles.name}>{item.name}</Text>
                        {item.favorite && <Text style={cdStyles.favBadge}>⭐</Text>}
                    </View>
                    <View style={cdStyles.statsBox}>
                        <View style={cdStyles.statCol}>
                            <Text style={cdStyles.statLabel}>착용 횟수</Text>
                            <Text style={cdStyles.statVal}>{item.wornCount}회</Text>
                        </View>
                        <View style={cdStyles.statDivider} />
                        <View style={cdStyles.statCol}>
                            <Text style={cdStyles.statLabel}>최근 착용일</Text>
                            <Text style={cdStyles.statVal}>{dateStr}</Text>
                        </View>
                    </View>
                    <View style={cdStyles.memoBox}>
                        <Text style={cdStyles.memoLabel}>📝 메모</Text>
                        <TextInput style={cdStyles.memoInput} placeholder="이 옷에 대한 메모를 남겨보세요..." placeholderTextColor="#9CA3AF" multiline />
                    </View>
                </View>
            </View>
        </Modal>
    );
}

function ClothTile({ item, onPress }) {
    return (
        <TouchableOpacity style={tStyles.tile} activeOpacity={0.82} onPress={() => onPress(item)}>
            <View style={[tStyles.img, { backgroundColor: item.color }]}>
                <Text style={{ fontSize: 28 }}>{item.emoji}</Text>
                {item.favorite && <Text style={tStyles.favBadge}>⭐</Text>}
            </View>
            <Text style={tStyles.name} numberOfLines={1}>{item.name}</Text>
            <Text style={tStyles.meta}>{item.wornCount}회 착용</Text>
        </TouchableOpacity>
    );
}

// ── 프리셋 모달 ───────────────────────────────────────
// ⚠️ [DEV ONLY] 로컬 state로 관리 — TODO: AsyncStorage/API 연동
function PresetModal({ visible, onClose, allClothes }) {
    const [presets, setPresets] = useState([
        { id: 'ps1', name: '출근룩', clothIds: ['cl0', 'cl2', 'cl4'] },
        { id: 'ps2', name: '주말 캐주얼', clothIds: ['cl1', 'cl5', 'cl7'] },
    ]);
    const [mode, setMode] = useState('list'); // 'list' | 'create'
    const [newName, setNewName] = useState('');
    const [presetSearch, setPresetSearch] = useState('');
    const [activePart, setActivePart] = useState('all');
    const [selected, setSelected] = useState(new Set());

    const toggleCloth = (id) => {
        setSelected(prev => {
            const s = new Set(prev);
            s.has(id) ? s.delete(id) : s.add(id);
            return s;
        });
    };

    const createPreset = () => {
        if (!newName.trim() || selected.size === 0) return;
        setPresets(p => [...p, { id: `ps${Date.now()}`, name: newName.trim(), clothIds: [...selected] }]);
        setNewName('');
        setPresetSearch('');
        setSelected(new Set());
        setMode('list');
    };

    const deletePreset = (id) => setPresets(p => p.filter(x => x.id !== id));

    const searchedClothes = allClothes.filter(c => {
        if (activePart !== 'all' && c.part !== activePart) return false;
        return c.name.includes(presetSearch.trim());
    });

    return (
        <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
            <View style={pmStyles.container}>
                <View style={pmStyles.header}>
                    <Text style={pmStyles.title}>👗 옷 프리셋</Text>
                    <TouchableOpacity onPress={onClose} style={pmStyles.closeBtn}>
                        <Text style={pmStyles.closeText}>✕</Text>
                    </TouchableOpacity>
                </View>

                {mode === 'list' ? (
                    <>
                        <FlatList
                            data={presets}
                            keyExtractor={p => p.id}
                            contentContainerStyle={{ padding: 16, gap: 10 }}
                            ListEmptyComponent={<Text style={pmStyles.emptyText}>저장된 프리셋이 없어요{'\n'}아래 + 버튼으로 만들어보세요</Text>}
                            renderItem={({ item }) => {
                                const clothes = allClothes.filter(c => item.clothIds.includes(c.id));
                                return (
                                    <View style={pmStyles.presetCard}>
                                        <View style={pmStyles.presetCardRow}>
                                            <Text style={pmStyles.presetName}>{item.name}</Text>
                                            <TouchableOpacity onPress={() => deletePreset(item.id)}>
                                                <Text style={pmStyles.deleteText}>삭제</Text>
                                            </TouchableOpacity>
                                        </View>
                                        <View style={pmStyles.presetChips}>
                                            {clothes.slice(0, 5).map(c => (
                                                <View key={c.id} style={[pmStyles.clothChip, { backgroundColor: c.color }]}>
                                                    <Text style={{ fontSize: 18 }}>{c.emoji}</Text>
                                                </View>
                                            ))}
                                            {item.clothIds.length > 5 && <Text style={pmStyles.moreText}>+{item.clothIds.length - 5}</Text>}
                                        </View>
                                        <Text style={pmStyles.presetMeta}>{clothes.length}벌 · {clothes.map(c => c.name).join(', ').slice(0, 32)}</Text>
                                    </View>
                                );
                            }}
                        />
                        <TouchableOpacity style={pmStyles.addBtn} onPress={() => setMode('create')} activeOpacity={0.85}>
                            <Text style={pmStyles.addBtnText}>+ 새 프리셋 만들기</Text>
                        </TouchableOpacity>
                    </>
                ) : (
                    <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }}>
                        <View>
                            <Text style={pmStyles.createLabel}>프리셋 이름</Text>
                            <TextInput
                                style={pmStyles.nameInput}
                                placeholder="예: 출근룩, 데이트룩..."
                                placeholderTextColor="#999"
                                value={newName}
                                onChangeText={setNewName}
                            />
                        </View>
                        
                        <View>
                            <Text style={pmStyles.createLabel}>옷 검색 ({selected.size}벌 선택됨)</Text>
                            <View style={pmStyles.searchBar}>
                                <Text style={{ fontSize: 16, color: '#999' }}>🔍</Text>
                                <TextInput
                                    style={pmStyles.searchInput2}
                                    placeholder="단어로 옷 필터링"
                                    placeholderTextColor="#999"
                                    value={presetSearch}
                                    onChangeText={setPresetSearch}
                                />
                                {presetSearch.length > 0 && (
                                    <TouchableOpacity onPress={() => setPresetSearch('')} style={{ padding: 4 }}>
                                        <Text style={{ fontSize: 15, color: '#999' }}>✕</Text>
                                    </TouchableOpacity>
                                )}
                            </View>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingVertical: 8 }}>
                                {['all', 'top', 'bottom', 'outer', 'shoes', 'acc'].map(p => (
                                    <TouchableOpacity 
                                        key={p} 
                                        style={[pmStyles.partChip, activePart === p && pmStyles.partChipActive]}
                                        onPress={() => setActivePart(p)}
                                    >
                                        <Text style={[pmStyles.partChipText, activePart === p && { color: '#fff' }]}>
                                            {p === 'all' ? '전체' : p === 'top' ? '상의' : p === 'bottom' ? '하의' : p === 'outer' ? '아우터' : '신발'}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                        </View>

                        <View style={pmStyles.clothGrid}>
                            {searchedClothes.length === 0 ? (
                                <Text style={{ color: '#999', marginTop: 10 }}>검색 결과가 없습니다.</Text>
                            ) : (
                                searchedClothes.map(c => {
                                    const isSel = selected.has(c.id);
                                    return (
                                        <TouchableOpacity
                                            key={c.id}
                                            style={pmStyles.clothItemWrap}
                                            onPress={() => toggleCloth(c.id)}
                                            activeOpacity={0.8}
                                        >
                                            <View style={[pmStyles.clothItem, { backgroundColor: c.color }, isSel && pmStyles.clothItemSelected]}>
                                                <Text style={{ fontSize: 32 }}>{c.emoji}</Text>
                                                {isSel && <View style={pmStyles.checkBadge}><Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>✓</Text></View>}
                                            </View>
                                            <Text style={pmStyles.clothItemName} numberOfLines={1}>{c.name}</Text>
                                        </TouchableOpacity>
                                    );
                                })
                            )}
                        </View>
                        <View style={{ flexDirection: 'row', gap: 12, marginTop: 10 }}>
                            <TouchableOpacity style={pmStyles.cancelBtn} onPress={() => { setMode('list'); setNewName(''); setPresetSearch(''); setActivePart('all'); setSelected(new Set()); }} activeOpacity={0.8}>
                                <Text style={pmStyles.cancelBtnText}>취소</Text>
                            </TouchableOpacity>
                            <TouchableOpacity style={pmStyles.saveBtn} onPress={createPreset} activeOpacity={0.85}>
                                <Text style={pmStyles.saveBtnText}>저장하기</Text>
                            </TouchableOpacity>
                        </View>
                    </ScrollView>
                )}
            </View>
        </Modal>
    );
}

// ── AI 추천 모의 기능 모달 ──────────────────────────────────
function AIRecommendModal({ visible, onClose, onConfirm, onPreset }) {
    const [step, setStep] = useState(0); 
    // 0: 폼 입력, 1: 로딩, 2: 결과 표시, 3: 다시 추천 입력, 4: 다시 로딩
    const [situation, setSituation] = useState('');
    const [tags, setTags] = useState('');
    const [condition, setCondition] = useState('');
    const [recommended, setRecommended] = useState(null);

    const spinRandom = () => {
        const top = ALL_CLOTHES.filter(c => c.part === 'top');
        const bottom = ALL_CLOTHES.filter(c => c.part === 'bottom');
        if (top.length === 0 || bottom.length === 0) {
            setRecommended([]);
            return;
        }
        const t = top[Math.floor(Math.random() * top.length)];
        const b = bottom[Math.floor(Math.random() * bottom.length)];
        setRecommended([t, b]);
    };

    useEffect(() => {
        if (visible) {
            setStep(0);
            setSituation('');
            setTags('');
            setCondition('');
        } else {
            setRecommended(null);
        }
    }, [visible]);

    const handleRecommendRequest = () => {
        if (!situation.trim() && !tags.trim()) {
            Alert.alert('알림', '상황이나 태그를 하나 이상 입력해주세요.');
            return;
        }
        setCondition(`${situation} ${tags}`.trim());
        setStep(1);
        spinRandom();
        setTimeout(() => setStep(2), 2000);
    };

    const handleRetry = () => {
        if (!condition.trim()) { setStep(1); spinRandom(); setTimeout(() => setStep(2), 2000); return; }
        setStep(4);
        setTimeout(() => { setStep(2); spinRandom(); }, 1500);
    };

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <View style={aiStyles.overlay}>
                <View style={[aiStyles.card, { minHeight: 320 }]}>
                    {step === 0 && (
                        <View style={{ flex: 1, justifyContent: 'center' }}>
                            <View style={aiStyles.header}>
                                <Text style={aiStyles.title}>✨ AI 추천 요구사항</Text>
                                <TouchableOpacity onPress={onClose} style={aiStyles.closeBtn}><Text style={aiStyles.closeText}>✕</Text></TouchableOpacity>
                            </View>
                            <Text style={aiStyles.desc}>어떤 상황에서 입을 옷인가요?</Text>
                            <TextInput
                                style={aiStyles.input}
                                placeholder="상황 입력 (예: 데이트, 면접, 운동 등)"
                                placeholderTextColor={COLORS.textLight}
                                value={situation}
                                onChangeText={setSituation}
                            />
                            <Text style={aiStyles.desc}>원하는 태그가 있다면 적어주세요!</Text>
                            <TextInput
                                style={aiStyles.input}
                                placeholder="태그 입력 (예: 따뜻하게, 포멀하게, 스트릿 등)"
                                placeholderTextColor={COLORS.textLight}
                                value={tags}
                                onChangeText={setTags}
                            />
                            <TouchableOpacity style={[aiStyles.primaryBtn, { marginTop: 10 }]} onPress={handleRecommendRequest} activeOpacity={0.8}>
                                <Text style={aiStyles.primaryBtnText}>이 조건으로 추천받기</Text>
                            </TouchableOpacity>
                        </View>
                    )}
                    {(step === 1 || step === 4) && (
                        <View style={aiStyles.loadingWrap}>
                            <Text style={{ fontSize: 40, marginBottom: 16 }}>✨</Text>
                            <Text style={aiStyles.loadingTitle}>
                                {step === 1 ? 'AI가 옷장을 분석 중입니다...' : `"${condition}" 조건으로\n다시 분석 중입니다...`}
                            </Text>
                            <Text style={aiStyles.loadingSub}>날씨와 취향을 고려하여 최적의 코디를 찾고 있어요.</Text>
                        </View>
                    )}
                    {step === 2 && recommended && (
                        <View style={{ flex: 1 }}>
                            <View style={aiStyles.header}>
                                <Text style={aiStyles.title}>✨ AI 추천 코디</Text>
                                <TouchableOpacity onPress={onClose} style={aiStyles.closeBtn}><Text style={aiStyles.closeText}>✕</Text></TouchableOpacity>
                            </View>
                            
                            <View style={aiStyles.resultContainer}>
                                <View style={aiStyles.clothRow}>
                                    {recommended.map(c => (
                                        <View key={c.id} style={aiStyles.clothBox}>
                                            <View style={[aiStyles.clothImg, { backgroundColor: c.color }]}><Text style={{ fontSize: 32 }}>{c.emoji}</Text></View>
                                            <Text style={aiStyles.clothName} numberOfLines={1}>{c.name}</Text>
                                        </View>
                                    ))}
                                </View>
                            </View>
                            
                            <TouchableOpacity style={aiStyles.actionBtn} onPress={() => setStep(3)} activeOpacity={0.8}>
                                <Text style={aiStyles.actionBtnText}>다시 추천받기 ↺</Text>
                            </TouchableOpacity>

                            <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
                                <TouchableOpacity 
                                    style={aiStyles.secondaryBtn} 
                                    onPress={() => { 
                                        if (!recommended || recommended.length === 0) {
                                            Alert.alert('알림', '추천된 옷이 없습니다.');
                                            return;
                                        }
                                        onPreset(recommended); 
                                        onClose(); 
                                    }} 
                                    activeOpacity={0.8}
                                >
                                    <Text style={aiStyles.secondaryBtnText}>프리셋 추가</Text>
                                </TouchableOpacity>
                                <TouchableOpacity 
                                    style={aiStyles.primaryBtn} 
                                    onPress={() => { 
                                        if (!recommended || recommended.length === 0) {
                                            Alert.alert('알림', '옷이 선택되지 않았습니다.');
                                            return;
                                        }
                                        Alert.alert('착장 확정', '오늘의 착장을 저장하시겠습니까?', [
                                            { text: '취소', style: 'cancel' },
                                            { text: '저장', onPress: () => { onConfirm(recommended); onClose(); } }
                                        ]);
                                    }} 
                                    activeOpacity={0.8}
                                >
                                    <Text style={aiStyles.primaryBtnText}>착장 확정</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    )}
                    {step === 3 && (
                        <View style={{ flex: 1 }}>
                            <View style={aiStyles.header}>
                                <Text style={aiStyles.title}>🤔 피드백 & 조건 추가</Text>
                                <TouchableOpacity onPress={() => setStep(2)} style={aiStyles.closeBtn}><Text style={aiStyles.closeText}>✕</Text></TouchableOpacity>
                            </View>
                            <Text style={aiStyles.desc}>예: "조금 더 따뜻하게", "포멀한 스타일로"</Text>
                            <TextInput
                                style={aiStyles.input}
                                placeholder="원하는 스타일이나 조건을 적어주세요!"
                                placeholderTextColor={COLORS.textLight}
                                value={condition}
                                onChangeText={setCondition}
                                autoFocus
                            />
                            <TouchableOpacity style={aiStyles.primaryBtn} onPress={handleRetry} activeOpacity={0.8}>
                                <Text style={aiStyles.primaryBtnText}>이 조건으로 추천받기</Text>
                            </TouchableOpacity>
                        </View>
                    )}
                </View>
            </View>
        </Modal>
    );
}


// ── 메인 ──────────────────────────────────────────────
export default function ClosetScreen() {
    const insets = useSafeAreaInsets();
    const { confirmTodayOutfit, cancelTodayOutfit, getTodayRecord } = useCalendar();

    const [activeTop, setActiveTop] = useState(null);    // 열린 대분류
    const [activeSub, setActiveSub] = useState({ part: 'all' }); // 각 대분류별 선택값
    const [sort, setSort] = useState('default');
    const [page, setPage] = useState(1);        // 더보기 페이지
    const [showPreset, setShowPreset] = useState(false); // 프리셋 모달
    const [showAI, setShowAI] = useState(false); // AI 추천 모달
    const [searchInput, setSearchInput] = useState(''); // 실시간 검색어
    
    const [detailItem, setDetailItem] = useState(null); // 표시할 옷 상세 아이템
    
    // FAB 애니메이션 상태
    const [fabOpen, setFabOpen] = useState(false);
    const fabAnim = useRef(new Animated.Value(0)).current;

    const toggleFab = () => {
        const toValue = fabOpen ? 0 : 1;
        setFabOpen(!fabOpen);
        Animated.spring(fabAnim, {
            toValue,
            useNativeDriver: true,
            friction: 6,
            tension: 50,
        }).start();
    };

    const todayRecord = getTodayRecord();
    const alreadyRecorded = !!todayRecord?.confirmedFromCloset;

    const handleSubChange = (topKey, subKey) => {
        setActiveSub(prev => ({ ...prev, [topKey]: subKey }));
        setPage(1);
    };

    // 필터 적용 (실시간, 클라이언트 사이드)
    const filtered = useMemo(() => {
        let list = [...ALL_CLOTHES];
        // 실시간 텍스트 검색
        const q = searchInput.trim().toLowerCase();
        if (q.length > 0) {
            list = list.filter(c => c.name.toLowerCase().includes(q));
        }
        // 부위 필터
        const part = activeSub.part;
        if (part && part !== 'all') list = list.filter(c => c.part === part);
        // 계절 필터
        const season = activeSub.season;
        if (season && season !== 'all') list = list.filter(c => c.season === season);

        // 정렬
        if (sort === 'recent_worn') list.sort((a, b) => b.lastWorn - a.lastWorn);
        else if (sort === 'most_worn') list.sort((a, b) => b.wornCount - a.wornCount);
        else if (sort === 'favorites') list.sort((a, b) => b.favorite - a.favorite);

        return list;
    }, [activeSub, sort, searchInput]);

    const visible = filtered.slice(0, page * PAGE_SIZE);
    const hasMore = visible.length < filtered.length;

    // 활성 필터 수
    const activeFilterCount = Object.values(activeSub).filter(v => v && v !== 'all').length;

    return (
        <View style={[styles.container, { paddingTop: insets.top }]}>
            {/* 헤더 */}
            <View style={styles.header}>
                <Text style={styles.headerTitle}>👗 내 옷장</Text>
                <Text style={styles.headerSub}>{ALL_CLOTHES.length}벌</Text>
            </View>

            <FlatList
                data={visible}
                keyExtractor={item => item.id}
                numColumns={COLS}
                columnWrapperStyle={{ gap: GAP }}
                ItemSeparatorComponent={() => <View style={{ height: GAP }} />}
                contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 }}
                showsVerticalScrollIndicator={false}
                stickyHeaderIndices={[0]}
                ListHeaderComponent={
                    <View style={{ backgroundColor: COLORS.background }}>
                        {/* 옷 이름 실시간 검색 */}
                        <View style={styles.searchWrap}>
                            <Text style={styles.searchIcon}>🔍</Text>
                            <TextInput
                                style={styles.searchInputMain}
                                placeholder="옷 이름 실시간 검색..."
                                placeholderTextColor={COLORS.textLight}
                                value={searchInput}
                                onChangeText={v => { setSearchInput(v); setPage(1); }}
                                returnKeyType="search"
                            />
                            {searchInput.length > 0 && (
                                <TouchableOpacity onPress={() => { setSearchInput(''); setPage(1); }} style={styles.clearSearchBtn}>
                                    <Text style={{ fontSize: 15, color: COLORS.textSecondary }}>✕</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                        {/* 필터바 */}
                        <FilterBar
                            activeTop={activeTop}
                            onTopChange={(key) => { setActiveTop(key); setPage(1); }}
                            activeSub={activeSub}
                            onSubChange={handleSubChange}
                        />

                        {/* 정렬 + 결과 수 */}
                        <View style={styles.sortRow}>
                            <Text style={styles.resultCount}>
                                {filtered.length}벌
                                {activeFilterCount > 0 && <Text style={{ color: COLORS.primary }}> (필터 {activeFilterCount}개 적용)</Text>}
                            </Text>
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingLeft: 8 }}>
                                {SORT_OPTIONS.map(s => (
                                    <TouchableOpacity key={s.key}
                                        style={[styles.sortChip, sort === s.key && styles.sortChipActive]}
                                        onPress={() => setSort(s.key)}
                                        activeOpacity={0.8}
                                    >
                                        <Text style={[styles.sortChipText, sort === s.key && { color: '#fff' }]}>{s.label}</Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                        </View>
                    </View>
                }
                ListFooterComponent={hasMore ? (
                    <TouchableOpacity style={styles.moreBtn} onPress={() => setPage(p => p + 1)} activeOpacity={0.8}>
                        <Text style={styles.moreBtnText}>더보기 +{filtered.length - visible.length}벌</Text>
                    </TouchableOpacity>
                ) : null}
                ListEmptyComponent={
                    <View style={styles.emptyWrap}>
                        <Text style={{ fontSize: 36 }}>🔍</Text>
                        <Text style={styles.emptyText}>조건에 맞는 옷이 없어요</Text>
                        <TouchableOpacity onPress={() => { setActiveSub({ part: 'all' }); setActiveTop(null); }}>
                            <Text style={styles.emptyReset}>필터 초기화</Text>
                        </TouchableOpacity>
                    </View>
                }
                renderItem={({ item }) => <ClothTile item={item} onPress={setDetailItem} />}
            />

            {/* 슬라이딩 FAB 메뉴 (오른쪽 하단) */}
            <View style={[styles.fabMenuContainer, { bottom: 16 + insets.bottom }]}>
                {/* 펼쳐지는 버튼들 (오른쪽에서 왼쪽으로 펼쳐짐) */}
                <Animated.View style={[styles.fabItemsRow, {
                    transform: [{
                        translateX: fabAnim.interpolate({
                            inputRange: [0, 1],
                            outputRange: [200, 0] // 200px 밖(오른쪽)에 숨어있다가 0으로 이동
                        })
                    }],
                    opacity: fabAnim,
                }]}>
                    {/* AI 추천 버튼 */}
                    <TouchableOpacity style={styles.subFab} activeOpacity={0.8} onPress={() => { setShowAI(true); toggleFab(); }}>
                        <Text style={{ fontSize: 16 }}>✨</Text>
                        <Text style={styles.subFabLabel}>AI 추천</Text>
                    </TouchableOpacity>

                    {/* 프리셋 버튼 */}
                    <TouchableOpacity style={styles.subFab} activeOpacity={0.8} onPress={() => { setShowPreset(true); toggleFab(); }}>
                        <Text style={{ fontSize: 16 }}>🗂️</Text>
                        <Text style={styles.subFabLabel}>프리셋</Text>
                    </TouchableOpacity>

                    {/* 오늘 착장 확정 버튼 */}
                    <TouchableOpacity 
                        style={[styles.subFab, alreadyRecorded && { backgroundColor: COLORS.success }]} 
                        activeOpacity={0.8} 
                        onPress={() => {
                            if (alreadyRecorded) {
                                // Toggle Off (Cancel)
                                cancelTodayOutfit();
                                Alert.alert('취소됨', '오늘 착장 확정이 취소되었습니다.');
                            } else {
                                if (filtered.length === 0) {
                                    Alert.alert('알림', '옷이 선택되지 않았습니다.');
                                    return;
                                }
                                Alert.alert('착장 확정', '오늘의 착장을 저장하시겠습니까?', [
                                    { text: '취소', style: 'cancel' },
                                    { 
                                        text: '저장', onPress: () => {
                                            const clothItems = filtered.slice(0, 10).map(c => ({
                                                part: c.part ?? 'top',
                                                emoji: c.emoji,
                                                label: c.name,
                                                color: c.color,
                                            }));
                                            const tags = Object.values(activeSub).filter(v => v && v !== 'all').map(v => `#${v}`);
                                            confirmTodayOutfit({ items: clothItems, note: '내 옷장에서 직접 확정 ✨' }, tags);
                                            Alert.alert('✅ 확정!', '오늘 착장이 기록되었습니다.');
                                            toggleFab();
                                        }
                                    }
                                ]);
                            }
                        }}
                    >
                        <Text style={{ fontSize: 16 }}>{alreadyRecorded ? '✅' : '📅'}</Text>
                        <Text style={[styles.subFabLabel, alreadyRecorded && { color: '#fff' }]}>
                            {alreadyRecorded ? '확정 취소' : '오늘 확정'}
                        </Text>
                    </TouchableOpacity>
                </Animated.View>

                {/* 메인 FAB 버튼 (+) */}
                <TouchableOpacity
                    style={[styles.mainFab, { transform: [{ rotate: fabAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '45deg'] }) }] }]}
                    onPress={toggleFab}
                    activeOpacity={0.85}
                >
                    <Text style={styles.mainFabText}>+</Text>
                </TouchableOpacity>
            </View>

            {/* 프리셋 모달 */}
            <PresetModal
                visible={showPreset}
                onClose={() => setShowPreset(false)}
                allClothes={ALL_CLOTHES}
            />

            {/* 아이템 상세 모달 */}
            <ClothDetailModal
                visible={!!detailItem}
                item={detailItem}
                onClose={() => setDetailItem(null)}
            />
            <AIRecommendModal 
                visible={showAI} 
                onClose={() => setShowAI(false)} 
                onConfirm={(recs) => {
                    const mapped = recs.map(c => ({ part: c.part, emoji: c.emoji, label: c.name, color: c.color }));
                    confirmTodayOutfit({ items: mapped, note: 'AI가 추천해준 코디 🤩' });
                    Alert.alert('확정 완료', '오늘의 착장으로 확정되었습니다.');
                }}
                onPreset={() => Alert.alert('안내', '해당 코디를 프리셋으로 저장했습니다. (모의 기능)')}
            />
        </View>
    );
}

// ── 스타일 ────────────────────────────────────────────
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    header: { flexDirection: 'row', alignItems: 'baseline', gap: 6, paddingHorizontal: 20, paddingVertical: 14, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
    headerTitle: { fontSize: 20, fontWeight: '800', color: COLORS.textPrimary },
    headerSub: { fontSize: 13, color: COLORS.textSecondary },
    sortRow: { flexDirection: 'row', alignItems: 'center', paddingTop: 10, paddingBottom: 10, paddingLeft: 0, gap: 4 },
    resultCount: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary, flexShrink: 0 },
    sortChip: { borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: COLORS.surface },
    sortChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
    sortChipText: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '600' },
    moreBtn: { marginTop: 12, paddingVertical: 12, borderRadius: 12, borderWidth: 1.5, borderColor: COLORS.primary, alignItems: 'center' },
    moreBtnText: { color: COLORS.primary, fontWeight: '700', fontSize: 13 },
    emptyWrap: { flex: 1, alignItems: 'center', paddingTop: 60, gap: 10 },
    emptyText: { fontSize: 15, fontWeight: '700', color: COLORS.textSecondary },
    emptyReset: { fontSize: 13, color: COLORS.primary, fontWeight: '700' },
    
    // Search Bar
    searchWrap: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
    searchIcon: { fontSize: 16, color: COLORS.textLight },
    searchInputMain: { flex: 1, fontSize: 14, color: COLORS.textPrimary, paddingVertical: 2 },
    clearSearchBtn: { padding: 4 },

    // FAB Slider
    fabMenuContainer: { position: 'absolute', right: 16, flexDirection: 'row', alignItems: 'center' },
    fabItemsRow: { flexDirection: 'row', marginRight: 12, gap: 12 },
    subFab: { 
        backgroundColor: COLORS.surface, borderRadius: 20, paddingVertical: 8, paddingHorizontal: 12, 
        alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.border,
        shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 3
    },
    subFabLabel: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary, marginTop: 2 },
    mainFab: { 
        width: 54, height: 54, borderRadius: 27, backgroundColor: COLORS.primary, 
        alignItems: 'center', justifyContent: 'center',
        shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.35, shadowRadius: 8, elevation: 6
    },
    mainFabText: { color: '#fff', fontSize: 32, fontWeight: '300', lineHeight: 36 },
});

const fStyles = StyleSheet.create({
    container: { backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border, paddingTop: 10, paddingBottom: 4 },
    topBar: { flexGrow: 0 },
    topBarContent: { paddingHorizontal: 16, gap: 8, flexDirection: 'row', paddingBottom: 8 },
    clearBtn: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, backgroundColor: COLORS.background, borderWidth: 1.5, borderColor: COLORS.textLight, alignItems: 'center' },
    clearBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
    topChip: { paddingHorizontal: 16, paddingVertical: 7, borderRadius: 20, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.background },
    topChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
    topChipFiltered: { backgroundColor: COLORS.primaryDark, borderColor: COLORS.primaryDark },
    topChipText: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary },
    subBar: {},
    subBarContent: { paddingHorizontal: 16, gap: 10, flexDirection: 'row', paddingVertical: 6 },
    subChip: { alignItems: 'center', gap: 2, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.background, minWidth: 52 },
    subChipActive: { backgroundColor: COLORS.primary + '18', borderColor: COLORS.primary },
    subEmoji: { fontSize: 18 },
    subLabel: { fontSize: 10, color: COLORS.textSecondary, fontWeight: '600' },
    subLabelActive: { color: COLORS.primary },
});

const tStyles = StyleSheet.create({
    tile: { width: TILE },
    img: { width: TILE, height: TILE, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
    favBadge: { position: 'absolute', top: 5, right: 5, fontSize: 12 },
    name: { fontSize: 11, fontWeight: '600', color: COLORS.textPrimary, marginTop: 2 },
    meta: { fontSize: 10, color: COLORS.textSecondary },
});

// ── 프리셋 모달 스타일 ─────────────────────────────────
const pmStyles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    header: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 20, paddingVertical: 16,
        backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border,
    },
    title: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary },
    closeBtn: { padding: 8 },
    closeText: { fontSize: 18, color: COLORS.textSecondary },
    emptyText: { textAlign: 'center', color: COLORS.textSecondary, fontSize: 14, marginTop: 40, lineHeight: 22 },
    presetCard: {
        backgroundColor: COLORS.surface, borderRadius: 16, padding: 14,
        borderWidth: 1, borderColor: COLORS.border,
        shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
    },
    presetCardRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
    presetName: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary },
    deleteText: { fontSize: 12, color: '#e53935', fontWeight: '600' },
    presetChips: { flexDirection: 'row', gap: 8, marginBottom: 8 },
    clothChip: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    moreText: { fontSize: 13, color: COLORS.textSecondary, alignSelf: 'center', fontWeight: '600' },
    presetMeta: { fontSize: 11, color: COLORS.textSecondary },
    addBtn: {
        margin: 16, backgroundColor: COLORS.primary, borderRadius: 14,
        paddingVertical: 15, alignItems: 'center',
        shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 6,
    },
    addBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
    createLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 6 },
    nameInput: {
        borderWidth: 1, borderColor: COLORS.border, borderRadius: 12,
        paddingHorizontal: 14, paddingVertical: 12,
        fontSize: 14, color: COLORS.textPrimary, backgroundColor: COLORS.surface,
    },
    searchBar: {
        flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.background,
        borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, paddingHorizontal: 12, height: 44,
    },
    searchInput2: {
        flex: 1, fontSize: 14, color: COLORS.textPrimary, marginLeft: 8,
    },
    partChip: {
        paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border,
    },
    partChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
    partChipText: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600' },
    clothGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 4 },
    clothItemWrap: { width: '30%', alignItems: 'center', gap: 6 },
    clothItem: { width: '100%', aspectRatio: 1, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
    clothItemSelected: { borderColor: COLORS.primary, borderWidth: 2.5 },
    clothItemName: { fontSize: 11, fontWeight: '700', color: COLORS.textPrimary, textAlign: 'center' },
    checkBadge: {
        position: 'absolute', top: -6, right: -6,
        width: 20, height: 20, borderRadius: 10,
        backgroundColor: COLORS.primary,
        alignItems: 'center', justifyContent: 'center',
    },
    cancelBtn: {
        flex: 1, backgroundColor: COLORS.background, borderRadius: 14,
        paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border,
    },
    cancelBtnText: { color: COLORS.textSecondary, fontWeight: '700', fontSize: 15 },
    saveBtn: {
        flex: 1, backgroundColor: COLORS.primary, borderRadius: 14,
        paddingVertical: 14, alignItems: 'center',
    },
    saveBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 }
});

// ── 상세 모달 스타일 ─────────────────────────────────
const cdStyles = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    card: { width: '100%', backgroundColor: COLORS.surface, borderRadius: 24, padding: 20, elevation: 5 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    title: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary },
    closeBtn: { padding: 4 },
    closeText: { fontSize: 18, color: COLORS.textSecondary },
    imgWrap: { width: 120, height: 120, borderRadius: 24, alignSelf: 'center', alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
    favBadge: { position: 'absolute', top: 10, right: 10, fontSize: 18 },
    infoRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 12 },
    name: { fontSize: 20, fontWeight: '800', color: COLORS.textPrimary, textAlign: 'center' },
    statsBox: { flexDirection: 'row', backgroundColor: COLORS.background, borderRadius: 16, padding: 16, marginBottom: 20, alignItems: 'center' },
    statCol: { flex: 1, alignItems: 'center' },
    statLabel: { fontSize: 11, color: COLORS.textSecondary, marginBottom: 4 },
    statVal: { fontSize: 15, fontWeight: '700', color: COLORS.primary },
    statDivider: { width: 1, height: 24, backgroundColor: COLORS.border, marginHorizontal: 12 },
    memoBox: { backgroundColor: COLORS.background, borderRadius: 12, padding: 14 },
    memoLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 8 },
    memoInput: { fontSize: 13, color: COLORS.textPrimary, minHeight: 60, textAlignVertical: 'top' },
});

// AI 추천 모달 스타일
const aiStyles = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 20 },
    card: { backgroundColor: COLORS.surface, borderRadius: 24, padding: 20, elevation: 6, minHeight: 300, justifyContent: 'center' },
    loadingWrap: { alignItems: 'center', paddingVertical: 30 },
    loadingTitle: { fontSize: 16, fontWeight: '800', color: COLORS.primary, textAlign: 'center', lineHeight: 24, marginBottom: 8 },
    loadingSub: { fontSize: 12, color: COLORS.textSecondary, textAlign: 'center' },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    title: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary },
    closeBtn: { padding: 4 },
    closeText: { fontSize: 18, color: COLORS.textSecondary },
    resultContainer: { backgroundColor: COLORS.background, borderRadius: 16, padding: 16, marginBottom: 16, alignItems: 'center' },
    clothRow: { flexDirection: 'row', gap: 16, justifyContent: 'center' },
    clothBox: { alignItems: 'center', width: 80 },
    clothImg: { width: 64, height: 64, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginBottom: 8 },
    clothName: { fontSize: 11, fontWeight: '700', color: COLORS.textPrimary, textAlign: 'center' },
    actionBtn: { paddingVertical: 12, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, marginBottom: 4 },
    actionBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
    primaryBtn: { backgroundColor: COLORS.primary, paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
    primaryBtnText: { color: '#fff', fontSize: 14, fontWeight: '700' },
    secondaryBtn: { backgroundColor: COLORS.background, paddingVertical: 14, borderRadius: 12, alignItems: 'center', borderWidth: 1, borderColor: COLORS.primary },
    secondaryBtnText: { color: COLORS.primary, fontSize: 14, fontWeight: '700' },
    desc: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 12 },
    input: { backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, padding: 14, fontSize: 14, color: COLORS.textPrimary, marginBottom: 16 },
});

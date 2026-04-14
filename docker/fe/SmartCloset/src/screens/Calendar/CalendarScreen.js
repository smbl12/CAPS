import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity, ScrollView,
    Modal, FlatList, TextInput, Dimensions, Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../../constants/colors';
import { useCalendar } from '../../context/CalendarContext';
import { ALL_CLOTHES } from '../../data/dummyData';

const { width: W } = Dimensions.get('window');
const CELL_W = Math.floor((W - 58) / 7); // 양옆 마진(32) + 내부 패딩(24) + 미세 오차 고려
const TILE_W = (W - 32 - 24) / 3; // 32: 좌우 패딩, 24: 컬럼간 gap(12*2)

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];

// ── 색상 팔레트 ──────────────────────────────
const PASTEL = [
    '#D4E8D8', '#E8D4D4', '#D4D8E8', '#E8E4D4',
    '#E4D4E8', '#D4E8E4', '#E8DDD4',
];

// ── 분류 프리셋 ─────────────────────────────────────────
const CLOTHING_PARTS = [
    { key: 'top', emoji: '👕', label: '상의' },
    { key: 'outer', emoji: '🧥', label: '아우터' },
    { key: 'bottom', emoji: '👖', label: '하의' },
    { key: 'dress', emoji: '👗', label: '원피스' },
    { key: 'shoes', emoji: '👟', label: '신발' },
    { key: 'hat', emoji: '🧢', label: '모자' },
    { key: 'bag', emoji: '👜', label: '가방' },
    { key: 'accessory', emoji: '💍', label: '액세서리' },
    { key: 'socks', emoji: '🧦', label: '양말' },
];

// ── 태그 프리셋 ─────────────────────────────────────────
const TAG_PRESETS = [
    '#데일리', '#출근룩', '#데이트룩', '#캐주얼',
    '#포멀', '#스포티', '#봄여름', '#가을', '#겨울', '#빈티지', '#미니멀',
];

// 파트별 태그 제안 맵
const PART_TAG_MAP = {
    top: ['#상의', '#캐주얼', '#데일리'],
    outer: ['#아우터', '#가을', '#겨울'],
    bottom: ['#하의', '#데일리', '#캐주얼'],
    dress: ['#원피스', '#데이트룩', '#봄여름'],
    shoes: ['#신발', '#스포티', '#캐주얼'],
    hat: ['#모자', '#스트릿', '#캐주얼'],
    bag: ['#가방', '#데일리'],
    accessory: ['#액세서리', '#데이트룩'],
    socks: ['#양말', '#스포티'],
};

// 사용 빈도 기반 태그 정렬
function getSortedTags(allRecords, items) {
    const tagCount = {};
    Object.values(allRecords).forEach(rec => {
        (rec.tags ?? []).forEach(t => { tagCount[t] = (tagCount[t] ?? 0) + 1; });
    });
    // 선택된 아이템 파트 기반 제안 태그
    const suggestedTags = new Set();
    (items ?? []).forEach(item => {
        (PART_TAG_MAP[item.part] ?? []).forEach(t => suggestedTags.add(t));
    });
    // TAG_PRESETS + 제안 태그 합쳐서 빈도순 정렬
    const allTags = [...new Set([...TAG_PRESETS, ...suggestedTags])];
    return allTags.sort((a, b) => ((tagCount[b] ?? 0) - (tagCount[a] ?? 0)));
}

// ── 더미 착용 기록 ⚠️ [DEV ONLY] ───
const today = new Date();
const makeRecord = (daysAgo, top, bottom, tags, weather) => {
    const d = new Date(today);
    d.setDate(d.getDate() - daysAgo);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return {
        key,
        items: [
            { part: 'top', emoji: '👕', label: top, color: PASTEL[0] },
            { part: 'bottom', emoji: '👖', label: bottom, color: PASTEL[2] },
        ],
        tags,
        weather,
        note: '',
        mood: '😊',
    };
};

const INIT_RECORDS = {};

const dateKey = (y, m, d) =>
    `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

function buildCalendar(year, month) {
    const firstDay = new Date(year, month, 1).getDay();
    const lastDate = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= lastDate; d++) cells.push(d);
    while (cells.length % 7 !== 0) cells.push(null);
    return cells;
}

const MOODS = ['😊', '😄', '😌', '🥰', '😎', '😴', '🤔', '😅'];

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 옷장 선택 모달 스타일 (컴포넌트 앞에 정의 필요)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const pickerStyles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    header: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 16, paddingVertical: 14,
        backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border,
    },
    title: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary },
    closeBtn: { padding: 8 },
    closeText: { fontSize: 18, color: COLORS.textSecondary },
    searchWrap: { paddingHorizontal: 16, paddingVertical: 10, backgroundColor: COLORS.surface },
    searchInput: {
        backgroundColor: COLORS.background, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 10,
        fontSize: 14, color: COLORS.textPrimary, borderWidth: 1, borderColor: COLORS.border,
    },
    filterScroll: { paddingHorizontal: 16, paddingVertical: 10, gap: 8, flexDirection: 'row' },
    filterWrap: { borderBottomWidth: 1, borderBottomColor: COLORS.border, backgroundColor: COLORS.surface },
    filterChip: {
        paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1.5,
        flexDirection: 'row', alignItems: 'center', gap: 6,
    },
    filterChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
    filterChipInactive: { backgroundColor: COLORS.background, borderColor: COLORS.border },
    filterEmoji: { fontSize: 14 },
    filterLabel: { fontSize: 13, fontWeight: '700' },
    tile: {
        width: TILE_W, borderRadius: 16, overflow: 'hidden',
        backgroundColor: COLORS.surface, borderWidth: 1.5, borderColor: COLORS.border,
        marginBottom: 12, alignItems: 'center', elevation: 2,
        shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4,
    },
    img: { width: '100%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
    name: { fontSize: 12, fontWeight: '700', color: COLORS.textPrimary, paddingVertical: 8, paddingHorizontal: 4, textAlign: 'center' },
    emptyText: { textAlign: 'center', color: COLORS.textSecondary, marginTop: 40, fontSize: 14 },
});

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 옷장 선택 모달 (그리드뷰)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function ClosetPickerModal({ visible, onClose, onSelect }) {
    const [activePart, setActivePart] = React.useState('all');
    const [searchQuery, setSearchQuery] = React.useState('');

    // 모달 열릴 때마다 상태 초기화
    useEffect(() => {
        if (visible) {
            setActivePart('all');
            setSearchQuery('');
        }
    }, [visible]);

    const filteredClothes = useMemo(() => {
        let result = ALL_CLOTHES;
        if (activePart !== 'all') {
            result = result.filter(c => c.part === activePart);
        }
        if (searchQuery.trim()) {
            const q = searchQuery.toLowerCase().trim();
            result = result.filter(c => c.name.toLowerCase().includes(q));
        }
        return result;
    }, [activePart, searchQuery]);

    const FILTERS = [
        { key: 'all', label: '전체', emoji: '👔' },
        ...CLOTHING_PARTS
    ];

    return (
        <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
            <View style={pickerStyles.container}>
                <View style={pickerStyles.header}>
                    <Text style={pickerStyles.title}>👗 내 옷장에서 선택</Text>
                    <TouchableOpacity onPress={onClose} style={pickerStyles.closeBtn}>
                        <Text style={pickerStyles.closeText}>✕</Text>
                    </TouchableOpacity>
                </View>

                {/* 검색 바 */}
                <View style={pickerStyles.searchWrap}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.background, borderRadius: 10, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 12 }}>
                        <TextInput
                            style={[pickerStyles.searchInput, { flex: 1, borderWidth: 0, paddingHorizontal: 0 }]}
                            placeholder="옷 이름으로 검색..."
                            placeholderTextColor={COLORS.textLight}
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                        />
                        {searchQuery.length > 0 && (
                            <TouchableOpacity onPress={() => setSearchQuery('')} style={{ padding: 8 }}>
                                <Text style={{ fontSize: 16, color: COLORS.textSecondary }}>✕</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                </View>

                {/* 파트 필터 */}
                <View style={pickerStyles.filterWrap}>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={pickerStyles.filterScroll}>
                        {FILTERS.map(p => {
                            const isActive = activePart === p.key;
                            return (
                                <TouchableOpacity
                                    key={p.key}
                                    style={[pickerStyles.filterChip, isActive ? pickerStyles.filterChipActive : pickerStyles.filterChipInactive]}
                                    onPress={() => setActivePart(p.key)}
                                    activeOpacity={0.8}
                                >
                                    <Text style={pickerStyles.filterEmoji}>{p.emoji}</Text>
                                    <Text style={[pickerStyles.filterLabel, { color: isActive ? '#fff' : COLORS.textSecondary }]}>{p.label}</Text>
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>
                </View>

                <FlatList
                    data={filteredClothes}
                    keyExtractor={item => item.id}
                    numColumns={3}
                    columnWrapperStyle={{ gap: 12, paddingHorizontal: 16 }}
                    contentContainerStyle={{ paddingVertical: 16, paddingBottom: 40 }}
                    ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
                    ListEmptyComponent={<Text style={pickerStyles.emptyText}>검색 결과가 없어요.</Text>}
                    renderItem={({ item }) => (
                        <TouchableOpacity
                            style={pickerStyles.tile}
                            activeOpacity={0.8}
                            onPress={() => { onSelect(item); onClose(); }}
                        >
                            <View style={[pickerStyles.img, { backgroundColor: item.color }]}>
                                <Text style={{ fontSize: 32 }}>{item.emoji}</Text>
                            </View>
                            <Text style={pickerStyles.name} numberOfLines={1}>{item.name}</Text>
                        </TouchableOpacity>
                    )}
                />
            </View>
        </Modal>
    );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 착용 기록 모달 (추가/편집)
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function RecordModal({ visible, dateStr, existingRecord, onClose, onSave }) {
    const [items, setItems] = useState(
        existingRecord?.items ?? [{ part: 'top', emoji: '👕', label: '', color: PASTEL[0] }]
    );
    const [tags, setTags] = useState(existingRecord?.tags ?? []);
    const [tagInput, setTagInput] = useState('');
    const [note, setNote] = useState(existingRecord?.note ?? '');
    const [mood, setMood] = useState(existingRecord?.mood ?? '😊');
    const [showPicker, setShowPicker] = useState(false);
    const [pickerTarget, setPickerTarget] = useState(null);

    // 모달 열릴 때마다 상태 초기화
    useEffect(() => {
        if (visible) {
            setItems(existingRecord?.items ?? [{ part: 'top', emoji: '👕', label: '', color: PASTEL[0] }]);
            setTags(existingRecord?.tags ?? []);
            setTagInput('');
            setNote(existingRecord?.note ?? '');
            setMood(existingRecord?.mood ?? '😊');
        }
    }, [visible]);

    const displayDate = dateStr
        ? new Date(dateStr).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' })
        : '';

    const handleSave = () => {
        const validItems = items.filter(it => it.label.trim());
        if (validItems.length === 0) { Alert.alert('알림', '최소 하나의 아이템을 추가해주세요'); return; }
        onSave({ key: dateStr, items: validItems, tags, note, mood, weather: '' });
        onClose();
    };

    const addItem = () => setItems(prev => [
        ...prev,
        { part: 'top', emoji: '👕', label: '', color: PASTEL[prev.length % PASTEL.length] },
    ]);
    const removeItem = idx => setItems(prev => prev.filter((_, i) => i !== idx));
    const updateItem = (idx, field, val) => setItems(prev => prev.map((it, i) => i === idx ? { ...it, [field]: val } : it));

    const toggleTag = (tag) => setTags(prev =>
        prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
    const addCustomTag = () => {
        const t = tagInput.trim();
        if (!t) return;
        const tag = t.startsWith('#') ? t : `#${t}`;
        if (!tags.includes(tag)) setTags(prev => [...prev, tag]);
        setTagInput('');
    };

    return (
        <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
            <View style={mStyles.container}>
                {/* 헤더 */}
                <View style={mStyles.header}>
                    <TouchableOpacity onPress={onClose} style={mStyles.cancelBtn}>
                        <Text style={mStyles.cancelText}>취소</Text>
                    </TouchableOpacity>
                    <View style={{ alignItems: 'center' }}>
                        <Text style={mStyles.headerTitle}>{existingRecord ? '기록 수정' : '오늘의 착장'}</Text>
                        <Text style={mStyles.headerDate}>{displayDate}</Text>
                    </View>
                    <TouchableOpacity onPress={handleSave} style={mStyles.saveBtn}>
                        <Text style={mStyles.saveText}>저장</Text>
                    </TouchableOpacity>
                </View>

                <ScrollView contentContainerStyle={{ padding: 20, gap: 24 }} keyboardShouldPersistTaps="handled">

                    {/* 무드 */}
                    <View>
                        <Text style={mStyles.sectionLabel}>오늘의 기분</Text>
                        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                            {MOODS.map(m => (
                                <TouchableOpacity
                                    key={m}
                                    style={[mStyles.moodBtn, mood === m && mStyles.moodBtnActive]}
                                    onPress={() => setMood(m)}
                                    activeOpacity={0.8}
                                >
                                    <Text style={{ fontSize: 22 }}>{m}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>

                    {/* 착용 아이템 */}
                    <View style={{ gap: 12 }}>
                        <Text style={mStyles.sectionLabel}>착용 아이템</Text>
                        {items.map((item, idx) => (
                            <View key={idx} style={mStyles.itemCard}>
                                {/* 파트 선택 */}
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 10 }}>
                                    <View style={{ flexDirection: 'row', gap: 6 }}>
                                        {CLOTHING_PARTS.map(p => (
                                            <TouchableOpacity
                                                key={p.key}
                                                style={[mStyles.partChip, item.part === p.key && mStyles.partChipActive]}
                                                onPress={() => updateItem(idx, 'part', p.key)}
                                                activeOpacity={0.8}
                                            >
                                                <Text style={{ fontSize: 12 }}>{p.emoji}</Text>
                                                <Text style={[mStyles.partLabel, item.part === p.key && { color: COLORS.primary }]}>{p.label}</Text>
                                            </TouchableOpacity>
                                        ))}
                                    </View>
                                </ScrollView>
                                {/* 색상 + 이름 */}
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                                    <View style={[mStyles.clothColor, { backgroundColor: item.color }]}>
                                        <Text style={{ fontSize: 18 }}>{CLOTHING_PARTS.find(p => p.key === item.part)?.emoji ?? '👕'}</Text>
                                    </View>
                                    <TextInput
                                        style={mStyles.itemInput}
                                        value={item.label}
                                        onChangeText={v => updateItem(idx, 'label', v)}
                                        placeholder="아이템 이름 (예: 화이트 셔츠)"
                                        placeholderTextColor={COLORS.textLight}
                                    />
                                    {items.length > 1 && (
                                        <TouchableOpacity onPress={() => removeItem(idx)} style={mStyles.removeBtn}>
                                            <Text style={mStyles.removeBtnText}>✕</Text>
                                        </TouchableOpacity>
                                    )}
                                </View>
                                {/* 옷장에서 선택 버튼 */}
                                <TouchableOpacity
                                    style={{ marginTop: 8, alignSelf: 'flex-start' }}
                                    onPress={() => { setPickerTarget(idx); setShowPicker(true); }}
                                    activeOpacity={0.8}
                                >
                                    <Text style={{ color: COLORS.primary, fontSize: 12, fontWeight: '600' }}>👗 내 옷장에서 선택</Text>
                                </TouchableOpacity>
                            </View>
                        ))}
                        <TouchableOpacity style={mStyles.addItemBtn} onPress={addItem} activeOpacity={0.8}>
                            <Text style={mStyles.addItemText}>+ 아이템 추가</Text>
                        </TouchableOpacity>
                    </View>

                    {/* 태그 */}
                    <View>
                        <Text style={mStyles.sectionLabel}>스타일 태그</Text>
                        {/* 파트 기반 제안 태그 */}
                        {items.length > 0 && items.some(it => it.part && PART_TAG_MAP[it.part]) && (
                            <View style={{ marginBottom: 8 }}>
                                <Text style={{ fontSize: 11, color: COLORS.textSecondary, fontWeight: '600', marginBottom: 6 }}>💡 착용 아이템 기반 추천</Text>
                                <View style={mStyles.tagWrap}>
                                    {[...new Set(items.flatMap(it => PART_TAG_MAP[it.part] ?? []))].map(tag => (
                                        <TouchableOpacity
                                            key={tag}
                                            style={[mStyles.tagChip, tags.includes(tag) && mStyles.tagChipActive, { borderColor: COLORS.primary + '60' }]}
                                            onPress={() => toggleTag(tag)}
                                            activeOpacity={0.8}
                                        >
                                            <Text style={[mStyles.tagText, tags.includes(tag) && { color: '#fff' }]}>{tag} ✦</Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>
                        )}
                        <View style={mStyles.tagWrap}>
                            {TAG_PRESETS.map(tag => (
                                <TouchableOpacity
                                    key={tag}
                                    style={[mStyles.tagChip, tags.includes(tag) && mStyles.tagChipActive]}
                                    onPress={() => toggleTag(tag)}
                                    activeOpacity={0.8}
                                >
                                    <Text style={[mStyles.tagText, tags.includes(tag) && { color: '#fff' }]}>{tag}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                        <View style={mStyles.tagInputRow}>
                            <TextInput
                                style={mStyles.tagInput}
                                value={tagInput}
                                onChangeText={setTagInput}
                                placeholder="나만의 태그 입력"
                                placeholderTextColor={COLORS.textLight}
                                onSubmitEditing={addCustomTag}
                            />
                            <TouchableOpacity style={mStyles.tagAddBtn} onPress={addCustomTag} activeOpacity={0.8}>
                                <Text style={mStyles.tagAddText}>+ 추가</Text>
                            </TouchableOpacity>
                        </View>
                        {/* 추가된 커스텀 태그 표시 */}
                        {tags.filter(t => !TAG_PRESETS.includes(t)).length > 0 && (
                            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                                <Text style={{ fontSize: 11, color: COLORS.textSecondary, fontWeight: '600', width: '100%' }}>나만의 태그</Text>
                                {tags.filter(t => ![...TAG_PRESETS, ...Object.values(PART_TAG_MAP).flat()].includes(t)).map(tag => (
                                    <TouchableOpacity
                                        key={tag}
                                        style={[mStyles.tagChip, mStyles.tagChipActive]}
                                        onPress={() => toggleTag(tag)}
                                        activeOpacity={0.8}
                                    >
                                        <Text style={[mStyles.tagText, { color: '#fff' }]}>{tag} ✕</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        )}
                    </View>

                    {/* 메모 */}
                    <View>
                        <Text style={mStyles.sectionLabel}>메모</Text>
                        <TextInput
                            style={mStyles.noteInput}
                            value={note}
                            onChangeText={setNote}
                            placeholder="오늘의 스타일 메모..."
                            placeholderTextColor={COLORS.textLight}
                            multiline
                        />
                    </View>

                </ScrollView>
            </View>

            {/* 옷장 선택 모달 */}
            <ClosetPickerModal
                visible={showPicker}
                onClose={() => setShowPicker(false)}
                onSelect={(cloth) => {
                    if (pickerTarget !== null) {
                        updateItem(pickerTarget, 'label', cloth.name);
                        updateItem(pickerTarget, 'emoji', cloth.emoji);
                        updateItem(pickerTarget, 'color', cloth.color);
                    }
                    setShowPicker(false);
                }}
            />
        </Modal>
    );
}


// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 드럼롤 피커 컴포넌트
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const ITEM_H = 48;
const YEARS = Array.from({ length: 11 }, (_, i) => 2020 + i);
const MONTHS = Array.from({ length: 12 }, (_, i) => i + 1);

function DrumRoll({ items, selectedIndex, onSelect, label, width = 90 }) {
    const scrollRef = useRef(null);
    const [localIdx, setLocalIdx] = useState(selectedIndex);

    useEffect(() => {
        setLocalIdx(selectedIndex);
        setTimeout(() => {
            scrollRef.current?.scrollTo({ y: selectedIndex * ITEM_H, animated: false });
        }, 50);
    }, [selectedIndex]);

    const handleScrollEnd = (e) => {
        const y = e.nativeEvent.contentOffset.y;
        const idx = Math.round(y / ITEM_H);
        const clamped = Math.max(0, Math.min(idx, items.length - 1));
        setLocalIdx(clamped);
        onSelect(clamped);
        scrollRef.current?.scrollTo({ y: clamped * ITEM_H, animated: true });
    };

    return (
        <View style={{ width, alignItems: 'center' }}>
            <Text style={ymStyles.drumLabel}>{label}</Text>
            <View style={ymStyles.drumContainer}>
                <View style={ymStyles.drumHighlight} pointerEvents="none" />
                <ScrollView
                    ref={scrollRef}
                    style={{ height: ITEM_H * 5 }}
                    showsVerticalScrollIndicator={false}
                    snapToInterval={ITEM_H}
                    decelerationRate="fast"
                    onMomentumScrollEnd={handleScrollEnd}
                    onScrollEndDrag={handleScrollEnd}
                    contentContainerStyle={{ paddingVertical: ITEM_H * 2 }}
                >
                    {items.map((item, idx) => (
                        <TouchableOpacity
                            key={String(item)}
                            style={[ymStyles.drumItem, localIdx === idx && ymStyles.drumItemActive]}
                            onPress={() => {
                                setLocalIdx(idx);
                                onSelect(idx);
                                scrollRef.current?.scrollTo({ y: idx * ITEM_H, animated: true });
                            }}
                            activeOpacity={0.8}
                        >
                            <Text style={[ymStyles.drumItemText, localIdx === idx && ymStyles.drumItemTextActive]}>
                                {String(item).padStart(2, '0')}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>
            </View>
        </View>
    );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 연/월 피커 모달
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function YearMonthPickerModal({ visible, year, month, onClose, onConfirm }) {
    const [tempYear, setTempYear] = useState(year);
    const [tempMonth, setTempMonth] = useState(month + 1);

    useEffect(() => {
        if (visible) {
            setTempYear(year);
            setTempMonth(month + 1);
        }
    }, [visible, year, month]);

    const yearIdx = YEARS.indexOf(tempYear);
    const monthIdx = tempMonth - 1;

    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <TouchableOpacity style={ymStyles.overlay} activeOpacity={1} onPress={onClose}>
                <View style={ymStyles.card} onStartShouldSetResponder={() => true}>
                    <Text style={ymStyles.title}>📅 날짜 선택</Text>
                    <View style={ymStyles.rowWrap}>
                        <DrumRoll
                            items={YEARS}
                            selectedIndex={yearIdx >= 0 ? yearIdx : 0}
                            onSelect={(idx) => setTempYear(YEARS[idx])}
                            label="년도"
                            width={140}
                        />
                        <Text style={ymStyles.separator}>•</Text>
                        <DrumRoll
                            items={MONTHS}
                            selectedIndex={monthIdx >= 0 ? monthIdx : 0}
                            onSelect={(idx) => setTempMonth(MONTHS[idx])}
                            label="월"
                            width={100}
                        />
                    </View>
                    <View style={ymStyles.btnRow}>
                        <TouchableOpacity style={ymStyles.cancelBtn} onPress={onClose} activeOpacity={0.8}>
                            <Text style={ymStyles.cancelText}>취소</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={ymStyles.confirmBtn}
                            onPress={() => { onConfirm(tempYear, tempMonth - 1); onClose(); }}
                            activeOpacity={0.8}
                        >
                            <Text style={ymStyles.confirmText}>확인</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </TouchableOpacity>
        </Modal>
    );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 날짜 상세 모달
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function DayDetailModal({ visible, dateStr, record, onClose, onEdit, onDelete }) {
    if (!record) return null;
    const displayDate = dateStr
        ? new Date(dateStr).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' })
        : '';
    return (
        <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
            <TouchableOpacity style={dStyles.overlay} onPress={onClose} activeOpacity={1}>
                <View style={dStyles.card} onStartShouldSetResponder={() => true}>
                    <View style={dStyles.header}>
                        <View>
                            <Text style={dStyles.dateText}>{displayDate}</Text>
                            <View style={dStyles.moodRow}>
                                <Text style={{ fontSize: 20 }}>{record.mood}</Text>
                                {record.weather ? <Text style={dStyles.weatherText}>{record.weather}</Text> : null}
                            </View>
                        </View>
                        <TouchableOpacity onPress={onClose} style={dStyles.closeBtn}>
                            <Text style={dStyles.closeBtnText}>✕</Text>
                        </TouchableOpacity>
                    </View>
                    <View style={dStyles.section}>
                        <Text style={dStyles.sectionLabel}>👚 착용 아이템</Text>
                        <View style={{ gap: 8, marginTop: 8 }}>
                            {record.items.map((item, idx) => (
                                <View key={idx} style={dStyles.clothRow}>
                                    <View style={[dStyles.clothIcon, { backgroundColor: item.color }]}>
                                        <Text style={{ fontSize: 18 }}>{item.emoji}</Text>
                                    </View>
                                    <View>
                                        <Text style={dStyles.clothPart}>
                                            {CLOTHING_PARTS.find(p => p.key === item.part)?.label ?? item.part}
                                        </Text>
                                        <Text style={dStyles.clothLabel}>{item.label}</Text>
                                    </View>
                                </View>
                            ))}
                        </View>
                    </View>
                    {record.tags?.length > 0 && (
                        <View style={dStyles.section}>
                            <Text style={dStyles.sectionLabel}>🏷 태그</Text>
                            <View style={dStyles.tagWrap}>
                                {record.tags.map(tag => (
                                    <View key={tag} style={dStyles.tagChip}>
                                        <Text style={dStyles.tagText}>{tag}</Text>
                                    </View>
                                ))}
                            </View>
                        </View>
                    )}
                    {record.note ? (
                        <View style={dStyles.section}>
                            <Text style={dStyles.sectionLabel}>📝 메모</Text>
                            <Text style={dStyles.noteText}>{record.note}</Text>
                        </View>
                    ) : null}
                    <View style={dStyles.actionRow}>
                        <TouchableOpacity style={dStyles.deleteBtn} onPress={onDelete} activeOpacity={0.8}>
                            <Text style={dStyles.deleteBtnText}>삭제</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={dStyles.editBtn} onPress={onEdit} activeOpacity={0.8}>
                            <Text style={dStyles.editBtnText}>✏️ 수정</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </TouchableOpacity>
        </Modal>
    );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 달력 날짜 셀
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
function DayCell({ day, date, record, isToday, isSelected, onPress }) {
    if (!day) return <View style={calStyles.cell} />;
    const top = record?.items.find(i => i.part === 'top' || i.part === 'outer');
    const bottom = record?.items.find(i => i.part === 'bottom' || i.part === 'dress');
    const weatherEmoji = record?.weather ? record.weather.split(' ')[0] : null;
    return (
        <TouchableOpacity
            style={[calStyles.cell, isSelected && calStyles.cellSelected]}
            onPress={() => onPress(date, day)}
            activeOpacity={0.7}
        >
            <View style={calStyles.dayHeader}>
                <View style={[calStyles.dayNumWrap, isToday && calStyles.todayCircle]}>
                    <Text style={[calStyles.dayNum,
                        isToday && { color: '#fff' },
                        date?.getDay() === 0 && calStyles.sunText,
                        date?.getDay() === 6 && calStyles.satText,
                    ]}>
                        {day}
                    </Text>
                </View>
                {weatherEmoji && <Text style={calStyles.weatherEmoji}>{weatherEmoji}</Text>}
            </View>
            {record ? (
                <View style={calStyles.recordPreview}>
                    <View style={[calStyles.miniCloth, { backgroundColor: top?.color ?? PASTEL[0] }]}>
                        <Text style={{ fontSize: 9 }}>{top?.emoji ?? '👕'}</Text>
                    </View>
                    {bottom && (
                        <View style={[calStyles.miniCloth, { backgroundColor: bottom.color }]}>
                            <Text style={{ fontSize: 9 }}>{bottom.emoji}</Text>
                        </View>
                    )}
                    {record.tags?.[0] && (
                        <Text style={calStyles.miniTag} numberOfLines={1}>
                            {record.tags[0].replace('#', '')}
                        </Text>
                    )}
                </View>
            ) : null}
        </TouchableOpacity>
    );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 이번 달 통계
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const STAT_TABS = ['이번 달 요약', '많이 입은 옷', '자주 쓴 태그'];

function MonthStats({ records, year, month }) {
    const [tab, setTab] = useState(0);
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
    const thisMonthKeys = Object.keys(records).filter(k => k.startsWith(prefix));
    const count = thisMonthKeys.length;
    const allItems = thisMonthKeys.flatMap(k => records[k].items ?? []);
    const allTags = thisMonthKeys.flatMap(k => records[k].tags ?? []);
    const clothMap = {};
    allItems.forEach(it => { if (it.label) clothMap[it.label] = (clothMap[it.label] ?? 0) + 1; });
    const topCloths = Object.entries(clothMap).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const tagMap = {};
    allTags.forEach(t => { tagMap[t] = (tagMap[t] ?? 0) + 1; });
    const topTags = Object.entries(tagMap).sort((a, b) => b[1] - a[1]).slice(0, 5);
    const maxCloth = topCloths[0]?.[1] ?? 1;
    const maxTag = topTags[0]?.[1] ?? 1;

    return (
        <View style={statStyles.box}>
            <View style={statStyles.tabRow}>
                {STAT_TABS.map((t, i) => (
                    <TouchableOpacity key={t}
                        style={[statStyles.tabBtn, tab === i && statStyles.tabBtnActive]}
                        onPress={() => setTab(i)} activeOpacity={0.8}>
                        <Text style={[statStyles.tabBtnText, tab === i && { color: '#fff' }]}>{t}</Text>
                    </TouchableOpacity>
                ))}
            </View>
            {tab === 0 && (
                <View style={statStyles.summaryRow}>
                    <View style={statStyles.summaryCard}>
                        <Text style={statStyles.summaryNum}>{count}</Text>
                        <Text style={statStyles.summaryLabel}>기록 일수</Text>
                    </View>
                    <View style={statStyles.summaryCard}>
                        <Text style={statStyles.summaryNum}>{allItems.length}</Text>
                        <Text style={statStyles.summaryLabel}>총 아이템</Text>
                    </View>
                    <View style={statStyles.summaryCard}>
                        <Text style={statStyles.summaryNum}>{topTags.length}</Text>
                        <Text style={statStyles.summaryLabel}>쓴 태그 수</Text>
                    </View>
                </View>
            )}
            {tab === 1 && (
                <View style={{ gap: 8 }}>
                    {topCloths.length > 0 ? topCloths.map(([label, cnt], i) => {
                        const it = allItems.find(x => x.label === label);
                        return (
                            <View key={label} style={statStyles.rankRow}>
                                <Text style={statStyles.rankNum}>{i + 1}</Text>
                                <Text style={{ fontSize: 16 }}>{it?.emoji ?? '👕'}</Text>
                                <Text style={statStyles.rankLabel} numberOfLines={1}>{label}</Text>
                                <View style={statStyles.rankBarTrack}>
                                    <View style={[statStyles.rankBarFill, { width: `${(cnt / maxCloth) * 100}%` }]} />
                                </View>
                                <Text style={statStyles.rankCnt}>{cnt}회</Text>
                            </View>
                        );
                    }) : <Text style={statStyles.emptyTxt}>기록된 옷이 없어요</Text>}
                </View>
            )}
            {tab === 2 && (
                <View style={{ gap: 8 }}>
                    {topTags.length > 0 ? topTags.map(([tag, cnt], i) => (
                        <View key={tag} style={statStyles.rankRow}>
                            <Text style={statStyles.rankNum}>{i + 1}</Text>
                            <Text style={statStyles.rankLabel} numberOfLines={1}>{tag}</Text>
                            <View style={statStyles.rankBarTrack}>
                                <View style={[statStyles.rankBarFill, { width: `${(cnt / maxTag) * 100}%`, backgroundColor: '#A5B4D4' }]} />
                            </View>
                            <Text style={statStyles.rankCnt}>{cnt}회</Text>
                        </View>
                    )) : <Text style={statStyles.emptyTxt}>태그 기록이 없어요</Text>}
                </View>
            )}
        </View>
    );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 메인 스크린
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
export default function CalendarScreen({ navigation }) {
    const insets = useSafeAreaInsets();
    const { records, saveRecord, deleteRecord } = useCalendar();
    const now = new Date();
    const [year, setYear] = useState(now.getFullYear());
    const [month, setMonth] = useState(now.getMonth());
    const [showYMPicker, setShowYMPicker] = useState(false);
    const [selectedDate, setSelectedDate] = useState(null);
    const [showAdd, setShowAdd] = useState(false);
    const [showDetail, setShowDetail] = useState(false);
    const [editMode, setEditMode] = useState(false);

    useEffect(() => {
        Object.values(INIT_RECORDS).forEach(rec => saveRecord(rec));
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    const cells = useMemo(() => buildCalendar(year, month), [year, month]);
    const todayKey = dateKey(now.getFullYear(), now.getMonth(), now.getDate());

    const prevMonth = () => {
        if (month === 0) { setYear(y => y - 1); setMonth(11); }
        else setMonth(m => m - 1);
    };
    const nextMonth = () => {
        if (month === 11) { setYear(y => y + 1); setMonth(0); }
        else setMonth(m => m + 1);
    };

    const handleDayPress = useCallback((date, day) => {
        if (!date) return;
        const key = dateKey(date.getFullYear(), date.getMonth(), date.getDate());
        setSelectedDate(key);
        if (records[key]) { setShowDetail(true); }
        else { setShowAdd(true); setEditMode(false); }
    }, [records]);

    const handleSaveRecord = useCallback((rec) => { saveRecord(rec); }, [saveRecord]);

    const handleDelete = useCallback(() => {
        Alert.alert('기록 삭제', '이 날의 착용 기록을 삭제할까요?', [
            { text: '취소', style: 'cancel' },
            { text: '삭제', style: 'destructive', onPress: () => { deleteRecord(selectedDate); setShowDetail(false); } },
        ]);
    }, [selectedDate, deleteRecord]);

    const handleEdit = useCallback(() => { setShowDetail(false); setEditMode(true); setShowAdd(true); }, []);

    const getCellDate = (day) => day ? new Date(year, month, day) : null;
    const selectedRecord = selectedDate ? records[selectedDate] : null;

    return (
        <View style={[styles.container, { paddingTop: insets.top }]}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <Text style={styles.backText}>← 뒤로</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>👗 착장 캘린더</Text>
                <TouchableOpacity
                    style={styles.addBtn}
                    onPress={() => { setSelectedDate(todayKey); setEditMode(false); setShowAdd(true); }}
                    activeOpacity={0.8}
                >
                    <Text style={styles.addBtnText}>+ 오늘의 옷</Text>
                </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }}>
                <View style={styles.monthNav}>
                    <TouchableOpacity onPress={prevMonth} style={styles.navBtn} activeOpacity={0.7}>
                        <Text style={styles.navBtnText}>‹</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => setShowYMPicker(true)} activeOpacity={0.8} style={{ alignItems: 'center' }}>
                        <View style={styles.monthTitleWrap}>
                            <Text style={styles.monthTitle}>{year}년 {month + 1}월</Text>
                            <Text style={styles.monthTitleCaret}>▾</Text>
                        </View>
                        <Text style={styles.monthSub}>
                            {Object.keys(records).filter(k => k.startsWith(`${year}-${String(month + 1).padStart(2, '0')}`)).length}일 기록됨
                        </Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={nextMonth} style={styles.navBtn} activeOpacity={0.7}>
                        <Text style={styles.navBtnText}>›</Text>
                    </TouchableOpacity>
                </View>

                <MonthStats records={records} year={year} month={month} />

                <View style={calStyles.wrapper}>
                    <View style={calStyles.weekHeader}>
                        {WEEKDAYS.map((w, i) => (
                            <Text key={w} style={[calStyles.weekLabel, i === 0 && { color: '#EF4444' }, i === 6 && { color: '#3B82F6' }]}>{w}</Text>
                        ))}
                    </View>
                    <View style={calStyles.grid}>
                        {cells.map((day, idx) => {
                            const cellDate = getCellDate(day);
                            const key = cellDate ? dateKey(cellDate.getFullYear(), cellDate.getMonth(), cellDate.getDate()) : null;
                            return (
                                <DayCell key={idx} day={day} date={cellDate}
                                    record={key ? records[key] : null}
                                    isToday={key === todayKey} isSelected={key === selectedDate}
                                    onPress={handleDayPress} />
                            );
                        })}
                    </View>
                </View>

                <View style={styles.listSection}>
                    <Text style={styles.listTitle}>📋 이번 달 착용 기록</Text>
                    {Object.keys(records)
                        .filter(k => k.startsWith(`${year}-${String(month + 1).padStart(2, '0')}`))
                        .sort((a, b) => b.localeCompare(a))
                        .map(k => {
                            const rec = records[k];
                            const d = new Date(k);
                            return (
                                <TouchableOpacity key={k} style={styles.listCard}
                                    onPress={() => { setSelectedDate(k); setShowDetail(true); }} activeOpacity={0.85}>
                                    <View style={styles.listDateBadge}>
                                        <Text style={styles.listDateNum}>{d.getDate()}</Text>
                                        <Text style={styles.listDateDay}>{WEEKDAYS[d.getDay()]}</Text>
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                                            {rec.items.slice(0, 3).map((item, i) => (
                                                <View key={i} style={[styles.listClothChip, { backgroundColor: item.color }]}>
                                                    <Text style={{ fontSize: 12 }}>{item.emoji}</Text>
                                                    <Text style={styles.listClothText} numberOfLines={1}>{item.label}</Text>
                                                </View>
                                            ))}
                                            {rec.items.length > 3 && <Text style={styles.moreItems}>+{rec.items.length - 3}</Text>}
                                        </View>
                                        <View style={{ flexDirection: 'row', gap: 4, flexWrap: 'wrap' }}>
                                            {rec.tags?.slice(0, 3).map(tag => <Text key={tag} style={styles.listTag}>{tag}</Text>)}
                                        </View>
                                    </View>
                                    <Text style={{ fontSize: 20 }}>{rec.mood}</Text>
                                </TouchableOpacity>
                            );
                        })}
                    {Object.keys(records).filter(k => k.startsWith(`${year}-${String(month + 1).padStart(2, '0')}`)).length === 0 && (
                        <View style={styles.emptyList}>
                            <Text style={{ fontSize: 36 }}>📅</Text>
                            <Text style={styles.emptyText}>이번 달 기록이 없어요</Text>
                            <Text style={styles.emptyDesc}>달력에서 날짜를 탭해 기록을 추가해보세요!</Text>
                        </View>
                    )}
                </View>
            </ScrollView>

            <RecordModal visible={showAdd} dateStr={selectedDate}
                existingRecord={editMode ? selectedRecord : null}
                onClose={() => { setShowAdd(false); setEditMode(false); }}
                onSave={handleSaveRecord} />
            <DayDetailModal visible={showDetail} dateStr={selectedDate} record={selectedRecord}
                onClose={() => setShowDetail(false)} onEdit={handleEdit} onDelete={handleDelete} />
            <YearMonthPickerModal visible={showYMPicker} year={year} month={month}
                onClose={() => setShowYMPicker(false)}
                onConfirm={(y, m) => { setYear(y); setMonth(m); }} />
        </View>
    );
}

// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// 스타일
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 12, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
    backBtn: { width: 56 },
    backText: { color: COLORS.primary, fontSize: 14, fontWeight: '600' },
    headerTitle: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary },
    addBtn: { backgroundColor: COLORS.primary, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 6 },
    addBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
    monthNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 16 },
    navBtn: { width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.surface, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.border },
    navBtnText: { fontSize: 22, color: COLORS.textPrimary, fontWeight: '300', lineHeight: 26 },
    monthTitleWrap: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    monthTitle: { fontSize: 20, fontWeight: '800', color: COLORS.textPrimary },
    monthTitleCaret: { fontSize: 13, color: COLORS.primary, fontWeight: '700', marginTop: 2 },
    monthSub: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
    listSection: { paddingHorizontal: 16, paddingTop: 8 },
    listTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 12 },
    listCard: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: COLORS.surface, borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: COLORS.border },
    listDateBadge: { width: 44, height: 52, borderRadius: 12, backgroundColor: COLORS.primary + '15', alignItems: 'center', justifyContent: 'center' },
    listDateNum: { fontSize: 18, fontWeight: '800', color: COLORS.primary },
    listDateDay: { fontSize: 11, color: COLORS.primary, fontWeight: '600' },
    listClothChip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3, maxWidth: 110 },
    listClothText: { fontSize: 11, fontWeight: '600', color: COLORS.textPrimary, flex: 1 },
    moreItems: { fontSize: 11, color: COLORS.textSecondary, alignSelf: 'center' },
    listTag: { fontSize: 11, color: COLORS.primary, fontWeight: '600' },
    emptyList: { alignItems: 'center', paddingVertical: 40, gap: 8 },
    emptyText: { fontSize: 16, fontWeight: '700', color: COLORS.textPrimary },
    emptyDesc: { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center' },
});

const calStyles = StyleSheet.create({
    wrapper: { marginHorizontal: 16, backgroundColor: COLORS.surface, borderRadius: 20, padding: 12, borderWidth: 1, borderColor: COLORS.border, marginBottom: 16 },
    weekHeader: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 6, paddingBottom: 6, borderBottomWidth: 1, borderBottomColor: COLORS.border },
    weekLabel: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary, width: CELL_W, textAlign: 'center' },
    grid: { flexDirection: 'row', flexWrap: 'wrap' },
    cell: { width: CELL_W, minHeight: 76, paddingVertical: 4, paddingHorizontal: 2, borderRadius: 10 },
    cellSelected: { backgroundColor: COLORS.primary + '12' },
    dayHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 1, marginBottom: 3 },
    dayNumWrap: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
    todayCircle: { backgroundColor: COLORS.primary },
    dayNum: { fontSize: 11, fontWeight: '700', color: COLORS.textPrimary },
    sunText: { color: '#EF4444' },
    satText: { color: '#3B82F6' },
    weatherEmoji: { fontSize: 10 },
    recordPreview: { alignItems: 'center', gap: 2 },
    miniCloth: { width: 20, height: 20, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
    miniTag: { fontSize: 7, color: COLORS.primary, fontWeight: '700', maxWidth: CELL_W - 4, textAlign: 'center' },
});

const statStyles = StyleSheet.create({
    box: { marginHorizontal: 16, marginBottom: 16, backgroundColor: COLORS.surface, borderRadius: 20, padding: 14, borderWidth: 1, borderColor: COLORS.border },
    tabRow: { flexDirection: 'row', gap: 6, marginBottom: 12 },
    tabBtn: { flex: 1, paddingVertical: 7, borderRadius: 14, borderWidth: 1.5, borderColor: COLORS.border, alignItems: 'center', backgroundColor: COLORS.background },
    tabBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
    tabBtnText: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
    summaryRow: { flexDirection: 'row', gap: 8 },
    summaryCard: { flex: 1, backgroundColor: COLORS.background, borderRadius: 12, padding: 10, alignItems: 'center', gap: 2 },
    summaryNum: { fontSize: 22, fontWeight: '900', color: COLORS.primary },
    summaryLabel: { fontSize: 10, color: COLORS.textSecondary, textAlign: 'center' },
    rankRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    rankNum: { fontSize: 12, fontWeight: '800', color: COLORS.primary, width: 14 },
    rankLabel: { fontSize: 12, fontWeight: '600', color: COLORS.textPrimary, width: 80 },
    rankBarTrack: { flex: 1, height: 18, backgroundColor: COLORS.background, borderRadius: 6, overflow: 'hidden' },
    rankBarFill: { height: '100%', backgroundColor: PASTEL[0], borderRadius: 6 },
    rankCnt: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary, width: 24, textAlign: 'right' },
    emptyTxt: { fontSize: 12, color: COLORS.textSecondary, textAlign: 'center', paddingVertical: 8 },
});

const mStyles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 14, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
    cancelBtn: { borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
    cancelText: { color: COLORS.textSecondary, fontSize: 14, fontWeight: '600' },
    saveBtn: { backgroundColor: COLORS.primary, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 6 },
    saveText: { color: '#fff', fontWeight: '700', fontSize: 14 },
    headerTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary },
    headerDate: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
    sectionLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 0.4 },
    moodBtn: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: 'transparent', alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.surface },
    moodBtnActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primary + '12' },
    itemCard: { backgroundColor: COLORS.surface, borderRadius: 14, padding: 12, borderWidth: 1, borderColor: COLORS.border },
    partChip: { alignItems: 'center', paddingHorizontal: 8, paddingVertical: 5, borderRadius: 10, borderWidth: 1.5, borderColor: COLORS.border, backgroundColor: COLORS.background, flexDirection: 'row', gap: 3 },
    partChipActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primary + '12' },
    partLabel: { fontSize: 10, fontWeight: '600', color: COLORS.textSecondary },
    clothColor: { width: 38, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    itemInput: { flex: 1, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13, color: COLORS.textPrimary, backgroundColor: COLORS.background },
    removeBtn: { padding: 6 },
    removeBtnText: { color: '#EF4444', fontSize: 14, fontWeight: '700' },
    addItemBtn: { borderWidth: 1.5, borderColor: COLORS.primary, borderStyle: 'dashed', borderRadius: 12, paddingVertical: 10, alignItems: 'center' },
    addItemText: { color: COLORS.primary, fontWeight: '700', fontSize: 13 },
    tagWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    tagChip: { borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: COLORS.background },
    tagChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
    tagText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
    tagInputRow: { flexDirection: 'row', gap: 8, marginTop: 10 },
    tagInput: { flex: 1, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, color: COLORS.textPrimary, backgroundColor: COLORS.background },
    tagAddBtn: { backgroundColor: COLORS.primary, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 8 },
    tagAddText: { color: '#fff', fontWeight: '700', fontSize: 12 },
    noteInput: { borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 13, color: COLORS.textPrimary, backgroundColor: COLORS.surface, minHeight: 80 },
});

const dStyles = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.48)', justifyContent: 'center', alignItems: 'center', padding: 24 },
    card: { backgroundColor: COLORS.surface, borderRadius: 24, padding: 20, width: '100%' },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
    dateText: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 4 },
    moodRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    weatherText: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '600' },
    closeBtn: { padding: 4 },
    closeBtnText: { fontSize: 16, color: COLORS.textSecondary },
    section: { marginBottom: 14 },
    sectionLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.4 },
    clothRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    clothIcon: { width: 40, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
    clothPart: { fontSize: 10, color: COLORS.textSecondary, fontWeight: '600' },
    clothLabel: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
    tagWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
    tagChip: { backgroundColor: COLORS.primary + '18', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4 },
    tagText: { fontSize: 12, color: COLORS.primary, fontWeight: '600' },
    noteText: { fontSize: 13, color: COLORS.textPrimary, lineHeight: 20, marginTop: 4 },
    actionRow: { flexDirection: 'row', gap: 10, marginTop: 8 },
    deleteBtn: { flex: 1, borderWidth: 1.5, borderColor: '#EF4444', borderRadius: 12, paddingVertical: 11, alignItems: 'center' },
    deleteBtnText: { color: '#EF4444', fontWeight: '700', fontSize: 14 },
    editBtn: { flex: 2, backgroundColor: COLORS.primary, borderRadius: 12, paddingVertical: 11, alignItems: 'center' },
    editBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
});

const ymStyles = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.48)', justifyContent: 'center', alignItems: 'center', padding: 32 },
    card: { backgroundColor: COLORS.surface, borderRadius: 24, padding: 24, width: '100%', alignItems: 'center' },
    title: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 20 },
    rowWrap: { flexDirection: 'row', alignItems: 'center', gap: 16, marginBottom: 24 },
    separator: { fontSize: 24, color: COLORS.border, fontWeight: '300', marginTop: 24 },
    drumLabel: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.5 },
    drumContainer: { position: 'relative', height: ITEM_H * 5, overflow: 'hidden', borderRadius: 16, backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border },
    drumHighlight: { position: 'absolute', top: ITEM_H * 2, left: 0, right: 0, height: ITEM_H, backgroundColor: COLORS.primary + '18', borderTopWidth: 1.5, borderBottomWidth: 1.5, borderColor: COLORS.primary + '55', zIndex: 2 },
    drumItem: { height: ITEM_H, alignItems: 'center', justifyContent: 'center' },
    drumItemActive: {},
    drumItemText: { fontSize: 18, fontWeight: '500', color: COLORS.textSecondary },
    drumItemTextActive: { fontSize: 22, fontWeight: '800', color: COLORS.primary },
    btnRow: { flexDirection: 'row', gap: 12, width: '100%' },
    cancelBtn: { flex: 1, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 14, paddingVertical: 13, alignItems: 'center' },
    cancelText: { color: COLORS.textSecondary, fontWeight: '700', fontSize: 15 },
    confirmBtn: { flex: 2, backgroundColor: COLORS.primary, borderRadius: 14, paddingVertical: 13, alignItems: 'center' },
    confirmText: { color: '#fff', fontWeight: '700', fontSize: 15 },
});

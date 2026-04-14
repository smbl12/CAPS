import React, { useState, useRef, useMemo } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity,
    ScrollView, FlatList, Dimensions, Animated,
    Modal, TextInput,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { COLORS } from '../../constants/colors';

const { width: W } = Dimensions.get('window');
const GAP = 2;
const TILE = (W - GAP * 2) / 3;
const LIMIT = 9;

// ⚠️ [DEV ONLY] 더미 데이터 — 빈 배열로 초기화 (API 연동 준비)
const PALETTE = ['#B5C9C3', '#D4A5A5', '#A5B4D4', '#C7B5D4', '#D4CCA5', '#A5D4B5', '#D4B5A5', '#B5A5D4', '#C9C3B5', '#A5C9D4'];

const SEASONS = ['봄', '여름', '가을', '겨울'];
const TONES = ['따뜻한 색', '차가운 색', '무채색', '파스텔'];
const ITEMS = ['티셔츠', '후드티', '스웨터', '재킷', '코트', '슬랙스', '청바지', '원피스', '스커트'];

// 기본적으로 빈 데이터로 시작
const MY_POSTS = [];
const REC_POSTS = [];
const PUB_POSTS = [];
const FAV_POSTS = []; 
const OFFICIAL = [];

const TABS = ['개인 피드', '공개 피드', '즐겨찾기'];
const SUB_TABS = ['공개', '친구', '공식'];

function PostTile({ post, onPress, onUserPress }) {
    return (
        <TouchableOpacity onPress={() => onPress(post)} activeOpacity={0.88}>
            <View style={[gStyles.tile, { backgroundColor: post.color }]}>
                <Text style={{ fontSize: 40 }}>👗</Text>
                
                <View style={gStyles.overlay}>
                    <TouchableOpacity onPress={() => onUserPress && onUserPress(post.username)} activeOpacity={0.7}>
                        <Text style={gStyles.overlayUser} numberOfLines={1}>{post.username}</Text>
                    </TouchableOpacity>
                    <Text style={gStyles.overlayText}>🤍{post.likes} 💬{post.comments}</Text>
                </View>
            </View>
        </TouchableOpacity>
    );
}

function PostGrid({ posts, onPress, onUserPress, initialLimit = LIMIT }) {
    const [showAll, setShowAll] = useState(false);
    const shown = showAll ? posts : posts.slice(0, initialLimit);
    return (
        <View>
            <View style={gStyles.grid}>
                {shown.map(p => <PostTile key={p.id} post={p} onPress={onPress} onUserPress={onUserPress} />)}
            </View>
            {!showAll && posts.length > initialLimit && (
                <TouchableOpacity style={gStyles.moreBtn} onPress={() => setShowAll(true)} activeOpacity={0.8}>
                    <Text style={gStyles.moreBtnText}>더보기 +{posts.length - initialLimit}</Text>
                </TouchableOpacity>
            )}
        </View>
    );
}

// ── 공식 피드 카드 ─────────────────────────────────────
function OfficialGrid({ posts, initialLimit = LIMIT }) {
    const [showAll, setShowAll] = useState(false);
    const shown = showAll ? posts : posts.slice(0, initialLimit);
    return (
        <View>
            {shown.map(item => (
                <TouchableOpacity key={item.id} style={oStyles.card} activeOpacity={0.88}>
                    <View style={[oStyles.imgBox, { backgroundColor: item.color }]}>
                        <Text style={{ fontSize: 40 }}>✨</Text>
                    </View>
                    <View style={oStyles.info}>
                        <View style={oStyles.brandRow}>
                            <Text style={oStyles.brand}>{item.brand}</Text>
                            <View style={oStyles.badge}><Text style={oStyles.badgeText}>{item.season}</Text></View>
                        </View>
                        <Text style={oStyles.desc}>{item.desc}</Text>
                        <Text style={oStyles.tags}>{item.tags.join('  ')}</Text>
                    </View>
                </TouchableOpacity>
            ))}
            {!showAll && posts.length > initialLimit && (
                <TouchableOpacity style={gStyles.moreBtn} onPress={() => setShowAll(true)} activeOpacity={0.8}>
                    <Text style={gStyles.moreBtnText}>공식 피드 더보기 +{posts.length - initialLimit}</Text>
                </TouchableOpacity>
            )}
        </View>
    );
}

// ── 폴더 추가 모달 ─────────────────────────────────────
function AddFolderModal({ visible, onClose, onAdd }) {
    const [name, setName] = useState('');
    const handleAdd = () => {
        if (!name.trim()) return;
        onAdd(name.trim());
        setName('');
        onClose();
    };
    return (
        <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
            <TouchableOpacity style={modalStyles.overlay} activeOpacity={1} onPress={onClose}>
                <TouchableOpacity style={modalStyles.card} activeOpacity={1}>
                    <Text style={modalStyles.title}>새 폴더 추가</Text>
                    <TextInput
                        style={modalStyles.input}
                        placeholder="이름을 입력하세요"
                        value={name}
                        onChangeText={setName}
                        autoFocus
                    />
                    <View style={modalStyles.btnRow}>
                        <TouchableOpacity style={[modalStyles.btn, modalStyles.btnCancel]} onPress={() => { setName(''); onClose(); }}>
                            <Text style={modalStyles.btnCancelText}>취소</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[modalStyles.btn, modalStyles.btnConfirm]} onPress={handleAdd}>
                            <Text style={modalStyles.btnConfirmText}>추가</Text>
                        </TouchableOpacity>
                    </View>
                </TouchableOpacity>
            </TouchableOpacity>
        </Modal>
    );
}

// ── 개인 피드 탭 ──────────────────────────────────────
const INIT_MY_FOLDERS = ['전체', '원피스', '양술쉽', '데일리', '특별'];

function PersonalFeed({ nav }) {
    const { isLoggedIn, hasPrefTest, user } = useAuth();
    const [folders, setFolders] = useState(INIT_MY_FOLDERS);
    const [folder, setFolder] = useState('전체');
    const [modalVisible, setModalVisible] = useState(false);

    // 폴더별 필터링 시뮬레이션
    const folderPosts = folder === '전체' ? MY_POSTS : MY_POSTS.slice(0, 0);

    if (!isLoggedIn) {
        return (
            <View style={lockStyles.container}>
                <Text style={lockStyles.icon}>🔒</Text>
                <Text style={lockStyles.title}>로그인이 필요합니다</Text>
                <Text style={lockStyles.desc}>개인 피드는 로그인 후 이용할 수 있어요.</Text>
                <TouchableOpacity style={lockStyles.btn} onPress={() => nav('Login')} activeOpacity={0.85}>
                    <Text style={lockStyles.btnText}>로그인 하러 가기</Text>
                </TouchableOpacity>
            </View>
        );
    }

    const myUsername = user?.name || '내 아이디';
    const profileColor = PALETTE[0]; 

    return (
        <View style={{ flex: 1 }}>
            <ScrollView showsVerticalScrollIndicator={false}>
                {/* 인스타 프로필 헤더 스타일 */}
                <View style={uStyles.profileSection}>
                    <TouchableOpacity style={[uStyles.avatar, { backgroundColor: profileColor }]} onPress={() => nav('MyPage')} activeOpacity={0.8}>
                        <Text style={{ fontSize: 36 }}>😎</Text>
                        <View style={uStyles.editBadge}><Text style={{ fontSize: 10, color: '#fff' }}>✏️</Text></View>
                    </TouchableOpacity>
                    
                    <View style={uStyles.statsRow}>
                        <View style={uStyles.statItem}>
                            <Text style={uStyles.statNum}>{MY_POSTS.length}</Text>
                            <Text style={uStyles.statLabel}>게시물</Text>
                        </View>
                        <TouchableOpacity style={uStyles.statItem} onPress={() => nav('FollowScreen', { username: myUsername, initialTab: 1 })} activeOpacity={0.8}>
                            <Text style={uStyles.statNum}>{user?.followerCount || 0}</Text>
                            <Text style={uStyles.statLabel}>팔로워</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={uStyles.statItem} onPress={() => nav('FollowScreen', { username: myUsername, initialTab: 0 })} activeOpacity={0.8}>
                            <Text style={uStyles.statNum}>{user?.followingCount || 0}</Text>
                            <Text style={uStyles.statLabel}>팔로잉</Text>
                        </TouchableOpacity>
                    </View>
                </View>
                
                <View style={uStyles.bioSection}>
                    <Text style={uStyles.displayName}>{myUsername}</Text>
                    <Text style={uStyles.bioText}>오늘의 코디를 기록하는 스마트 옷장 👗✨</Text>
                </View>

                {/* 폴더 탭 */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8, gap: 8 }}>
                    {folders.map(f => (
                        <TouchableOpacity key={f}
                            style={[fdStyles.folderChip, folder === f && fdStyles.folderChipActive]}
                            onPress={() => setFolder(f)} activeOpacity={0.8}>
                            <Text style={[fdStyles.folderChipText, folder === f && { color: '#fff' }]}>
                                📂 {f}
                            </Text>
                        </TouchableOpacity>
                    ))}
                    <TouchableOpacity style={fdStyles.addFolderChip} onPress={() => setModalVisible(true)} activeOpacity={0.8}>
                        <Text style={fdStyles.addFolderText}>+ 폴더 추가</Text>
                    </TouchableOpacity>
                </ScrollView>

                <View style={{ paddingHorizontal: 16, paddingTop: 4 }}>
                    <Text style={gStyles.sectionTitle}>📸 {folder === '전체' ? '내 게시물' : `${folder} 폴더`}</Text>
                </View>
                <PostGrid posts={folderPosts} onPress={p => nav('PostDetail', { post: p })}
                    onUserPress={(u) => nav('UserFeed', { username: u })} />

                <View style={{ paddingHorizontal: 16, paddingTop: 20 }}>
                    <Text style={gStyles.sectionTitle}>✨ 추천 피드</Text>
                </View>
                {hasPrefTest ? (
                    <PostGrid posts={REC_POSTS} onPress={p => nav('PostDetail', { post: p })}
                        onUserPress={(u) => nav('UserFeed', { username: u })} />
                ) : (
                    <View style={lockStyles.inlineCard}>
                        <Text style={lockStyles.inlineIcon}>🎯</Text>
                        <Text style={lockStyles.inlineTitle}>선호도 테스트를 완료해주세요</Text>
                        <Text style={lockStyles.inlineDesc}>나의 스타일 취향을 분석하면{'\n'}맞춤 추천 피드를 보여드려요!</Text>
                        <TouchableOpacity style={lockStyles.inlineBtn}
                            onPress={() => nav('PreferenceTest')} activeOpacity={0.85}>
                            <Text style={lockStyles.inlineBtnText}>선호도 테스트 하러 가기 →</Text>
                        </TouchableOpacity>
                    </View>
                )}
                <View style={{ height: 20 }} />
            </ScrollView>
            
            <AddFolderModal 
                visible={modalVisible} 
                onClose={() => setModalVisible(false)} 
                onAdd={(name) => {
                    if (!folders.includes(name)) setFolders([...folders, name]);
                    setFolder(name);
                }} 
            />
        </View>
    );
}

// ── 공개 피드 탭 (필터 + 그리드 + 공식 피드 섹션) ──────
const FILTER_GROUPS = [
    { key: 'season', label: '계절', options: SEASONS },
    { key: 'tone', label: '색감', options: TONES },
    { key: 'item', label: '아이템', options: ITEMS },
];

function FilterChip({ label, active, onPress }) {
    return (
        <TouchableOpacity
            style={[fStyles.chip, active && fStyles.chipActive]}
            onPress={onPress}
            activeOpacity={0.8}
        >
            <Text style={[fStyles.chipText, active && fStyles.chipTextActive]}>{label}</Text>
        </TouchableOpacity>
    );
}

function PublicFeed({ nav }) {
    // 서브 탭: 0: 공개(전체), 1: 친구, 2: 공식
    const [subTab, setSubTab] = useState(0);

    // 필터 상태 (공개 피드 전용)
    const [filters, setFilters] = useState({ season: new Set(), tone: new Set(), item: new Set() });
    const [filterOpen, setFilterOpen] = useState(false);

    const toggleFilter = (group, value) => {
        setFilters(prev => {
            const next = new Set(prev[group]);
            next.has(value) ? next.delete(value) : next.add(value);
            return { ...prev, [group]: next };
        });
    };

    const activeCount = filters.season.size + filters.tone.size + filters.item.size;
    const clearFilters = () => setFilters({ season: new Set(), tone: new Set(), item: new Set() });

    const filtered = useMemo(() => {
        return PUB_POSTS.filter(p => {
            if (filters.season.size && !filters.season.has(p.season)) return false;
            if (filters.tone.size && !filters.tone.has(p.tone)) return false;
            if (filters.item.size && !filters.item.has(p.item)) return false;
            return true;
        });
    }, [filters]);

    return (
        <View style={{ flex: 1 }}>
            {/* 서브 탭 바 */}
            <View style={subStyles.bar}>
                {SUB_TABS.map((tab, idx) => (
                    <TouchableOpacity 
                        key={tab} 
                        style={[subStyles.btn, subTab === idx && subStyles.btnActive]} 
                        onPress={() => setSubTab(idx)}
                        activeOpacity={0.8}
                    >
                        <Text style={[subStyles.text, subTab === idx && subStyles.textActive]}>{tab}</Text>
                    </TouchableOpacity>
                ))}
            </View>

            {/* 필터 헤더 및 렌더링은 서브탭이 "공개"일때만 표시 */}
            {subTab === 0 && (
                <>
                    <View style={fStyles.filterBar}>
                        <TouchableOpacity
                            style={[fStyles.filterToggleBtn, activeCount > 0 && fStyles.filterToggleBtnActive]}
                            onPress={() => setFilterOpen(v => !v)}
                            activeOpacity={0.8}
                        >
                            <Text style={[fStyles.filterToggleText, activeCount > 0 && { color: '#fff' }]} >
                                🔽 필터{activeCount > 0 ? ` (${activeCount})` : ''}
                            </Text>
                        </TouchableOpacity>
                        {activeCount > 0 && (
                            <TouchableOpacity onPress={clearFilters} style={fStyles.clearBtn}>
                                <Text style={fStyles.clearBtnText}>초기화</Text>
                            </TouchableOpacity>
                        )}
                    </View>

                    {filterOpen && (
                        <View style={fStyles.panel}>
                            {FILTER_GROUPS.map(group => (
                                <View key={group.key} style={fStyles.group}>
                                    <Text style={fStyles.groupLabel}>{group.label}</Text>
                                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                        <View style={fStyles.chipRow}>
                                            {group.options.map(opt => (
                                                <FilterChip
                                                    key={opt}
                                                    label={opt}
                                                    active={filters[group.key].has(opt)}
                                                    onPress={() => toggleFilter(group.key, opt)}
                                                />
                                            ))}
                                        </View>
                                    </ScrollView>
                                </View>
                            ))}
                        </View>
                    )}

                    <ScrollView showsVerticalScrollIndicator={false}>
                        <View style={{ paddingHorizontal: 16, paddingTop: 14 }}>
                            <Text style={gStyles.sectionTitle}>
                                🌐 전체 피드
                                {activeCount > 0 && <Text style={{ color: COLORS.primary }}> · 필터 적용 중</Text>}
                            </Text>
                        </View>
                        {filtered.length > 0 ? (
                            <PostGrid posts={filtered} onPress={p => nav('PostDetail', { post: p })}
                                onUserPress={(u) => nav('UserFeed', { username: u })} />
                        ) : (
                            <View style={lockStyles.inlineCard}>
                                <Text style={{ fontSize: 30 }}>🔍</Text>
                                <Text style={lockStyles.inlineTitle}>해당 필터의 게시물이 없어요</Text>
                                <TouchableOpacity style={lockStyles.inlineBtn} onPress={clearFilters}>
                                    <Text style={lockStyles.inlineBtnText}>필터 초기화</Text>
                                </TouchableOpacity>
                            </View>
                        )}
                        <View style={{ height: 20 }} />
                    </ScrollView>
                </>
            )}

            {subTab === 1 && <FriendFeed nav={nav} />}
            {subTab === 2 && <OfficialFeed nav={nav} />}
        </View>
    );
}

// ── 보조: 친구 피드 & 공식 피드 컴포넌트 ─────────────────────
function OfficialFeed({ nav }) {
    return (
        <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
            <View style={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 10 }}>
                <Text style={gStyles.sectionTitle}>🏷️ 공식 브랜드 피드</Text>
                <Text style={[gStyles.sectionTitle, { fontSize: 12, fontWeight: '400', color: COLORS.textSecondary, marginTop: -6 }]}>
                    패션 브랜드 및 트렌드 큐레이션
                </Text>
            </View>
            <OfficialGrid posts={OFFICIAL} />
            <View style={{ height: 40 }} />
        </ScrollView>
    );
}

function FriendFeed({ nav }) {
    const { isLoggedIn } = useAuth();
    // 더미 친구 피드
    const friendPosts = PUB_POSTS.slice(0, 15);

    if (!isLoggedIn) {
        return (
            <View style={lockStyles.container}>
                <Text style={lockStyles.icon}>👥</Text>
                <Text style={lockStyles.title}>로그인이 필요합니다</Text>
                <Text style={lockStyles.desc}>친구가 올린 피드는 로그인 후 볼 수 있어요.</Text>
            </View>
        );
    }
    return (
        <ScrollView showsVerticalScrollIndicator={false} style={{ flex: 1 }}>
            <View style={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 10 }}>
                <Text style={gStyles.sectionTitle}>🤝 친구들의 최신 피드</Text>
            </View>
            {friendPosts.length > 0 ? (
                <PostGrid posts={friendPosts} onPress={p => nav('PostDetail', { post: p })}
                    onUserPress={(u) => nav('UserFeed', { username: u })} />
            ) : (
                <View style={lockStyles.inlineCard}>
                    <Text style={{ fontSize: 30 }}>💬</Text>
                    <Text style={lockStyles.inlineTitle}>아직 친구의 게시물이 없어요</Text>
                </View>
            )}
            <View style={{ height: 40 }} />
        </ScrollView>
    );
}

// ── 즐겨찾기 탭 ───────────────────────────────────────
const INIT_FAV_FOLDERS = ['전체', '가수', '디자이너', '주말룩', '명품'];

function FavoritesFeed({ nav }) {
    const { isLoggedIn } = useAuth();
    const [folders, setFolders] = useState(INIT_FAV_FOLDERS);
    const [folder, setFolder] = useState('전체');
    const [modalVisible, setModalVisible] = useState(false);
    const [filterOpen, setFilterOpen] = useState(false);
    const [activeSeasons, setActiveSeasons] = useState(new Set());

    const toggleSeason = (s) => {
        setActiveSeasons(prev => {
            const n = new Set(prev);
            n.has(s) ? n.delete(s) : n.add(s);
            return n;
        });
    };

    const favPosts = activeSeasons.size > 0
        ? FAV_POSTS.filter(p => activeSeasons.has(p.season))
        : FAV_POSTS;

    if (!isLoggedIn) {
        return (
            <View style={lockStyles.container}>
                <Text style={lockStyles.icon}>🔖</Text>
                <Text style={lockStyles.title}>로그인이 필요합니다</Text>
                <Text style={lockStyles.desc}>즐겨찾기는 로그인 후 이용할 수 있어요.</Text>
                <TouchableOpacity style={lockStyles.btn} onPress={() => nav('Login')} activeOpacity={0.85}>
                    <Text style={lockStyles.btnText}>로그인 하러 가기</Text>
                </TouchableOpacity>
            </View>
        );
    }

    if (FAV_POSTS.length === 0) {
        return (
            <View style={lockStyles.container}>
                <Text style={lockStyles.icon}>🔖</Text>
                <Text style={lockStyles.title}>즐겨찾기한 게시물이 없어요</Text>
                <Text style={lockStyles.desc}>마음에 드는 게시물을 저장해보세요!</Text>
            </View>
        );
    }

    return (
        <View style={{ flex: 1 }}>
            <ScrollView showsVerticalScrollIndicator={false}>
                {/* 폴더 탭 */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4, gap: 8 }}>
                    {folders.map(f => (
                        <TouchableOpacity key={f}
                            style={[fdStyles.folderChip, folder === f && fdStyles.folderChipActive]}
                            onPress={() => setFolder(f)} activeOpacity={0.8}>
                            <Text style={[fdStyles.folderChipText, folder === f && { color: '#fff' }]}>
                                📂 {f}
                            </Text>
                        </TouchableOpacity>
                    ))}
                    <TouchableOpacity style={fdStyles.addFolderChip} onPress={() => setModalVisible(true)} activeOpacity={0.8}>
                        <Text style={fdStyles.addFolderText}>+ 폴더 추가</Text>
                    </TouchableOpacity>
                </ScrollView>

                {/* 필터 바 */}
                <View style={fdStyles.filterBarRow}>
                    <TouchableOpacity
                        style={[fdStyles.filterToggleBtn, activeSeasons.size > 0 && fdStyles.filterToggleBtnActive]}
                        onPress={() => setFilterOpen(v => !v)} activeOpacity={0.8}>
                        <Text style={[fdStyles.filterToggleText, activeSeasons.size > 0 && { color: '#fff' }]}>
                            🔥 계절{activeSeasons.size > 0 ? ` (${activeSeasons.size})` : ''}
                        </Text>
                    </TouchableOpacity>
                    {activeSeasons.size > 0 && (
                        <TouchableOpacity onPress={() => setActiveSeasons(new Set())} style={fdStyles.clearBtn}>
                            <Text style={fdStyles.clearBtnText}>지우기</Text>
                        </TouchableOpacity>
                    )}
                </View>
                {filterOpen && (
                    <View style={fdStyles.filterPanel}>
                        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
                            {SEASONS.map(s => (
                                <TouchableOpacity key={s}
                                    style={[fdStyles.filterChip, activeSeasons.has(s) && fdStyles.filterChipActive]}
                                    onPress={() => toggleSeason(s)} activeOpacity={0.8}>
                                    <Text style={[fdStyles.filterChipText, activeSeasons.has(s) && { color: '#fff' }]}>{s}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>
                )}

                <View style={{ paddingHorizontal: 16, paddingTop: 12 }}>
                    <Text style={gStyles.sectionTitle}>🔖 {folder === '전체' ? '저장한 게시물' : `${folder} 폴더`}</Text>
                </View>
                {favPosts.length > 0 ? (
                    <PostGrid posts={favPosts} onPress={p => nav('PostDetail', { post: p })}
                        onUserPress={(u) => nav('UserFeed', { username: u })} />
                ) : (
                    <View style={lockStyles.inlineCard}>
                        <Text style={{ fontSize: 30 }}>🔍</Text>
                        <Text style={lockStyles.inlineTitle}>해당 필터의 게시물이 없어요</Text>
                        <TouchableOpacity style={lockStyles.inlineBtn} onPress={() => setActiveSeasons(new Set())}>
                            <Text style={lockStyles.inlineBtnText}>필터 지우기</Text>
                        </TouchableOpacity>
                    </View>
                )}
                <View style={{ height: 20 }} />
            </ScrollView>

            <AddFolderModal 
                visible={modalVisible} 
                onClose={() => setModalVisible(false)} 
                onAdd={(name) => {
                    if (!folders.includes(name)) setFolders([...folders, name]);
                    setFolder(name);
                }} 
            />
        </View>
    );
}

// ── 메인 ──────────────────────────────────────────────
export default function CommunityScreen({ navigation }) {
    const insets = useSafeAreaInsets();
    const [activeTab, setActiveTab] = useState(0);
    const indicAnim = useRef(new Animated.Value(0)).current;
    const TAB_W = W / TABS.length;

    const switchTab = (idx) => {
        setActiveTab(idx);
        Animated.spring(indicAnim, { toValue: idx, useNativeDriver: true, friction: 7 }).start();
    };

    const indicX = indicAnim.interpolate({
        inputRange: TABS.map((_, i) => i),
        outputRange: TABS.map((_, i) => i * TAB_W),
    });

    const nav = (screen, params) => navigation.navigate(screen, params);

    return (
        <View style={[styles.container, { paddingTop: insets.top }]}>
            <View style={styles.topHeader}>
                <Text style={styles.topTitle}>커뮤니티</Text>
                <TouchableOpacity style={styles.writeBtn} onPress={() => nav('WritePost')} activeOpacity={0.8}>
                    <Text style={styles.writeBtnText}>✏️ 글쓰기</Text>
                </TouchableOpacity>
            </View>

            <View style={{ flex: 1 }}>
                {activeTab === 0 && <PersonalFeed nav={nav} />}
                {activeTab === 1 && <PublicFeed nav={nav} />}
                {activeTab === 2 && <FavoritesFeed nav={nav} />}
            </View>

            <View style={[styles.tabBar, { paddingBottom: insets.bottom > 0 ? 0 : 4 }]}>
                <Animated.View style={[styles.tabIndicator, {
                    width: TAB_W - 24,
                    transform: [{ translateX: Animated.add(indicX, new Animated.Value(12)) }],
                }]} />
                {TABS.map((tab, idx) => (
                    <TouchableOpacity key={tab} style={styles.tabItem} onPress={() => switchTab(idx)} activeOpacity={0.75}>
                        <Text style={[styles.tabLabel, activeTab === idx && styles.tabLabelActive]}>{tab}</Text>
                    </TouchableOpacity>
                ))}
            </View>
        </View>
    );
}

// ── 스타일 ────────────────────────────────────────────
const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    topHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingVertical: 12, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border },
    topTitle: { fontSize: 20, fontWeight: '800', color: COLORS.textPrimary },
    writeBtn: { backgroundColor: COLORS.primary, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 7 },
    writeBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
    tabBar: { flexDirection: 'row', backgroundColor: COLORS.surface, borderTopWidth: 1, borderTopColor: COLORS.border, height: 48, position: 'relative' },
    tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    tabLabel: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
    tabLabelActive: { color: COLORS.primary, fontWeight: '800' },
    tabIndicator: { position: 'absolute', top: 0, height: 2.5, backgroundColor: COLORS.primary, borderRadius: 2 },
});

const subStyles = StyleSheet.create({
    bar: { flexDirection: 'row', backgroundColor: COLORS.surface, paddingHorizontal: 10, paddingVertical: 8, gap: 10, borderBottomWidth: 1, borderBottomColor: COLORS.border },
    btn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, backgroundColor: COLORS.background },
    btnActive: { backgroundColor: COLORS.primary },
    text: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
    textActive: { color: '#fff', fontWeight: '800' },
});

const gStyles = StyleSheet.create({
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
    tile: { width: TILE, height: TILE, alignItems: 'center', justifyContent: 'center', position: 'relative' },
    overlay: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 6, paddingVertical: 6, backgroundColor: 'rgba(0,0,0,0.3)', borderBottomLeftRadius: 4, borderBottomRightRadius: 4 },
    overlayUser: { fontSize: 11, fontWeight: '800', color: '#fff', marginBottom: 2, textShadowColor: 'rgba(0,0,0,0.3)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
    overlayText: { fontSize: 10, color: '#eee', fontWeight: '600' },
    sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 10 },
    moreBtn: { marginHorizontal: 16, marginTop: 10, marginBottom: 4, paddingVertical: 10, borderRadius: 10, borderWidth: 1.5, borderColor: COLORS.primary, alignItems: 'center' },
    moreBtnText: { color: COLORS.primary, fontWeight: '700', fontSize: 13 },
});

const fStyles = StyleSheet.create({
    filterBar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border, gap: 8 },
    filterToggleBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.background, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6 },
    filterToggleBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
    filterToggleText: { fontSize: 13, fontWeight: '600', color: COLORS.textSecondary },
    clearBtn: { paddingHorizontal: 10, paddingVertical: 6 },
    clearBtnText: { fontSize: 12, color: COLORS.error ?? '#e53935', fontWeight: '600' },
    panel: { backgroundColor: COLORS.surface, paddingHorizontal: 12, paddingBottom: 12, borderBottomWidth: 1, borderBottomColor: COLORS.border },
    group: { marginTop: 10 },
    groupLabel: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 6, textTransform: 'uppercase', letterSpacing: 0.4 },
    chipRow: { flexDirection: 'row', gap: 8 },
    chip: { backgroundColor: COLORS.background, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 5 },
    chipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
    chipText: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '600' },
    chipTextActive: { color: '#fff' },
});

// 폴더/필터 공통 스타일
const fdStyles = StyleSheet.create({
    folderChip: {
        borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 20,
        paddingHorizontal: 14, paddingVertical: 7, backgroundColor: COLORS.surface,
    },
    folderChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
    folderChipText: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary },
    addFolderChip: {
        borderWidth: 1.5, borderColor: COLORS.primary, borderRadius: 20, borderStyle: 'dashed',
        paddingHorizontal: 14, paddingVertical: 7, backgroundColor: 'transparent',
    },
    addFolderText: { fontSize: 13, fontWeight: '600', color: COLORS.primary },
    filterBarRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, gap: 8 },
    filterToggleBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.background, borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5 },
    filterToggleBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
    filterToggleText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
    clearBtn: { paddingHorizontal: 6, paddingVertical: 4 },
    clearBtnText: { fontSize: 12, color: '#e53935', fontWeight: '600' },
    filterPanel: { paddingHorizontal: 16, paddingBottom: 8 },
    filterChip: { borderWidth: 1.5, borderColor: COLORS.border, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: COLORS.background },
    filterChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
    filterChipText: { fontSize: 12, color: COLORS.textSecondary, fontWeight: '600' },
});

const uStyles = StyleSheet.create({
    profileSection: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12, gap: 20 },
    avatar: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center', borderWidth: 2.5, borderColor: COLORS.primary + '44', position: 'relative' },
    editBadge: { position: 'absolute', bottom: 0, right: 0, backgroundColor: COLORS.primary, width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: COLORS.background },
    statsRow: { flex: 1, flexDirection: 'row', justifyContent: 'space-around' },
    statItem: { alignItems: 'center', gap: 2 },
    statNum: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary },
    statLabel: { fontSize: 11, color: COLORS.textSecondary, fontWeight: '500' },
    bioSection: { paddingHorizontal: 20, paddingBottom: 12 },
    displayName: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 2 },
    bioText: { fontSize: 12, color: COLORS.textSecondary, lineHeight: 18 },
});

const oStyles = StyleSheet.create({
    card: { backgroundColor: COLORS.surface, borderRadius: 16, marginHorizontal: 16, marginBottom: 10, overflow: 'hidden', elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.07, shadowRadius: 6 },
    imgBox: { height: 130, alignItems: 'center', justifyContent: 'center' },
    info: { padding: 12 },
    brandRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
    brand: { fontSize: 15, fontWeight: '800', color: COLORS.textPrimary },
    badge: { backgroundColor: COLORS.primary + '22', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 2 },
    badgeText: { fontSize: 11, color: COLORS.primary, fontWeight: '700' },
    desc: { fontSize: 13, color: COLORS.textSecondary, marginBottom: 6 },
    tags: { fontSize: 12, color: COLORS.primary, fontWeight: '600' },
});

const lockStyles = StyleSheet.create({
    container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 },
    icon: { fontSize: 48 },
    title: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary, textAlign: 'center' },
    desc: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 20 },
    btn: { marginTop: 8, backgroundColor: COLORS.primary, borderRadius: 14, paddingHorizontal: 28, paddingVertical: 14, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 },
    btnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
    inlineCard: { margin: 16, padding: 20, backgroundColor: COLORS.surface, borderRadius: 16, alignItems: 'center', gap: 8, borderWidth: 1.5, borderColor: COLORS.primary + '44', elevation: 2 },
    inlineIcon: { fontSize: 36 },
    inlineTitle: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary, textAlign: 'center' },
    inlineDesc: { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 20 },
    inlineBtn: { marginTop: 4, backgroundColor: COLORS.primary, borderRadius: 12, paddingHorizontal: 20, paddingVertical: 11 },
    inlineBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
});

const modalStyles = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' },
    card: { width: 280, backgroundColor: COLORS.surface, borderRadius: 16, padding: 20, elevation: 5 },
    title: { fontSize: 16, fontWeight: '800', color: COLORS.textPrimary, marginBottom: 16, textAlign: 'center' },
    input: { borderWidth: 1, borderColor: COLORS.border, borderRadius: 10, padding: 12, fontSize: 14, marginBottom: 20, color: COLORS.textPrimary },
    btnRow: { flexDirection: 'row', gap: 10 },
    btn: { flex: 1, paddingVertical: 12, borderRadius: 10, alignItems: 'center' },
    btnCancel: { backgroundColor: COLORS.background },
    btnConfirm: { backgroundColor: COLORS.primary },
    btnCancelText: { color: COLORS.textSecondary, fontWeight: '700' },
    btnConfirmText: { color: '#fff', fontWeight: '700' },
});

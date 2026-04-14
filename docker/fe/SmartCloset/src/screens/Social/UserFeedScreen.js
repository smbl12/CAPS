import React, { useState } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity,
    ScrollView, FlatList, Dimensions, Alert, ToastAndroid, Platform
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../../constants/colors';

const { width: W } = Dimensions.get('window');
const GAP = 2;
const TILE = (W - GAP * 2) / 3;

// ⚠️ [DEV 무더미] 더미 데이터
const PALETTE = ['#B5C9C3', '#D4A5A5', '#A5B4D4', '#C7B5D4', '#D4CCA5', '#A5D4B5'];
const makePost = (i) => ({
    id: `up${i}`,
    color: PALETTE[i % PALETTE.length],
    likes: Math.floor(Math.random() * 500) + 10,
    comments: Math.floor(Math.random() * 80),
    caption: ['OOTD 😊', '오늘 코디', '봄 룩🌸', '데일리✨', '출근룩'][i % 5],
    author: { username: 'user_dummy', name: 'User 1', emoji: '😊' }
});

const USER_POSTS = [];
const AVATAR_COLORS = ['#B5C9C3', '#D4A5A5', '#A5B4D4', '#C7B5D4', '#D4CCA5', '#A5D4B5'];

const DUMMY_FOLDERS = [];

function PostMini({ post, onPress }) {
    return (
        <TouchableOpacity onPress={() => onPress(post)} activeOpacity={0.88}>
            <View style={[gridStyles.tile, { backgroundColor: post.color }]}>
                <Text style={{ fontSize: 40 }}>👗</Text>

                <View style={gridStyles.overlay}>
                    <Text style={gridStyles.overlayUser} numberOfLines={1}>{post.author.username}</Text>
                    <Text style={gridStyles.overlayText}>🤍{post.likes} 💬{post.comments}</Text>
                </View>
            </View>
        </TouchableOpacity>
    );
}

export default function UserFeedScreen({ navigation, route }) {
    const insets = useSafeAreaInsets();
    const { username = 'user_001', readOnly = false } = route.params ?? {};
    const [isFollowing, setIsFollowing] = useState(false);
    const [feedTab, setFeedTab] = useState('all');

    // 해당 유저 프로필 초기화 (API 연동 준비)
    const userColor = AVATAR_COLORS[username.charCodeAt(username.length - 1) % AVATAR_COLORS.length] || AVATAR_COLORS[0];
    const postCount = 0;
    const followerCount = 0;
    const followingCount = 0;

    const handleFollowToggle = () => {
        if (isFollowing) {
            Alert.alert('언팔로우', `${username}님을 언팔로우 하시겠어요?`, [
                { text: '취소', style: 'cancel' },
                {
                    text: '언팔로우', style: 'destructive', onPress: () => {
                        setIsFollowing(false);
                    }
                },
            ]);
        } else {
            setIsFollowing(true);
            if (Platform.OS === 'android') {
                ToastAndroid.show(`${username}님을 팔로우했습니다!`, ToastAndroid.SHORT);
            } else {
                Alert.alert('알림', `${username}님을 팔로우했습니다!`);
            }
        }
    };

    const handleMessage = () => {
        navigation.navigate('Message', { username });
    };

    // 타인 페이지에서 팔로워/팔로잉 숫자 탭 시 FollowScreen으로 (readOnly 모드 전달)
    const goFollowScreen = (initialTabValue) => {
        navigation.navigate('FollowScreen', {
            username,
            initialTab: initialTabValue,
            readOnly: true
        });
    };

    return (
        <View style={[styles.container, { paddingTop: insets.top }]}>
            {/* 헤더 */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <Text style={styles.backText}>← 뒤로</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>{username}</Text>
                <View style={{ width: 60 }} />
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
                {/* 프로필 섹션 */}
                <View style={styles.profileSection}>
                    <View style={[styles.avatar, { backgroundColor: userColor }]}>
                        <Text style={{ fontSize: 36 }}>😊</Text>
                    </View>

                    {/* 통계 */}
                    <View style={styles.statsRow}>
                        <View style={styles.statItem}>
                            <Text style={styles.statNum}>{postCount}</Text>
                            <Text style={styles.statLabel}>게시물</Text>
                        </View>
                        <TouchableOpacity
                            style={styles.statItem}
                            onPress={() => goFollowScreen(1)} // 1: 팔로워
                            activeOpacity={0.8}
                        >
                            <Text style={styles.statNum}>{followerCount.toLocaleString()}</Text>
                            <Text style={styles.statLabel}>팔로워</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={styles.statItem}
                            onPress={() => goFollowScreen(0)} // 0: 팔로잉
                            activeOpacity={0.8}
                        >
                            <Text style={styles.statNum}>{followingCount}</Text>
                            <Text style={styles.statLabel}>팔로잉</Text>
                        </TouchableOpacity>
                    </View>
                </View>

                {/* 유저명 & 바이오 */}
                <View style={styles.bioSection}>
                    <Text style={styles.displayName}>{username}</Text>
                    <Text style={styles.bioText}>패션을 사랑하는 스타일리스트 ✨{'\n'}매일 OOTD 업로드 중 🧡</Text>
                </View>

                {/* 팔로우 버튼 */}
                <View style={styles.actionRow}>
                    <TouchableOpacity
                        style={[styles.followBtn, isFollowing && styles.followBtnActive]}
                        onPress={handleFollowToggle}
                        activeOpacity={0.85}
                    >
                        <Text style={[styles.followBtnText, isFollowing && styles.followBtnTextActive]}>
                            {isFollowing ? '✓ 팔로잉' : '팔로우'}
                        </Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.msgBtn} onPress={handleMessage} activeOpacity={0.85}>
                        <Text style={styles.msgBtnText}>💬 메시지</Text>
                    </TouchableOpacity>
                </View>

                {/* 피드 탭 (전체 | 폴더) */}
                <View style={styles.feedTabRow}>
                    <TouchableOpacity
                        style={[styles.feedTabBtn, feedTab === 'all' && styles.feedTabBtnActive]}
                        onPress={() => setFeedTab('all')}
                        activeOpacity={0.8}
                    >
                        <Text style={[styles.feedTabText, feedTab === 'all' && styles.feedTabTextActive]}>
                            최신 📱
                        </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.feedTabBtn, feedTab === 'folders' && styles.feedTabBtnActive]}
                        onPress={() => setFeedTab('folders')}
                        activeOpacity={0.8}
                    >
                        <Text style={[styles.feedTabText, feedTab === 'folders' && styles.feedTabTextActive]}>
                            폴더 📁
                        </Text>
                    </TouchableOpacity>
                </View>

                {/* 게시물 영역 */}
                {feedTab === 'all' ? (
                    <View style={gridStyles.grid}>
                        {USER_POSTS.map(post => (
                            <PostMini
                                key={post.id}
                                post={post}
                                onPress={(p) => navigation.navigate('PostDetail', { post: p })}
                            />
                        ))}
                    </View>
                ) : (
                    <View style={styles.folderListContainer}>
                        {DUMMY_FOLDERS.map(folder => (
                            <TouchableOpacity
                                key={folder.id}
                                style={styles.folderItem}
                                activeOpacity={0.8}
                                onPress={() => {
                                    Alert.alert('권한 안내', `'${folder.name}' 폴더는 권한이 있는 사용자(친구/팔로워)만 열람할 수 있습니다.`);
                                }}
                            >
                                <View style={styles.folderIconWrap}>
                                    <Text style={{ fontSize: 24 }}>📁</Text>
                                </View>
                                <View style={{ flex: 1, marginLeft: 12 }}>
                                    <Text style={styles.folderName}>{folder.name}</Text>
                                    <Text style={styles.folderCount}>{folder.count}개 게시물</Text>
                                </View>
                                <Text style={{ color: COLORS.textLight }}>›</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                )}

                <View style={{ height: 40 }} />
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    header: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
        paddingHorizontal: 16, paddingVertical: 12,
        backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.border,
    },
    backBtn: { width: 60 },
    backText: { color: COLORS.primary, fontSize: 14, fontWeight: '600' },
    headerTitle: { fontSize: 17, fontWeight: '800', color: COLORS.textPrimary },
    profileSection: {
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12, gap: 20,
    },
    avatar: {
        width: 80, height: 80, borderRadius: 40,
        alignItems: 'center', justifyContent: 'center',
        borderWidth: 2.5, borderColor: COLORS.primary + '44',
    },
    statsRow: { flex: 1, flexDirection: 'row', justifyContent: 'space-around' },
    statItem: { alignItems: 'center', gap: 2 },
    statNum: { fontSize: 18, fontWeight: '800', color: COLORS.textPrimary },
    statLabel: { fontSize: 11, color: COLORS.textSecondary, fontWeight: '500' },
    bioSection: { paddingHorizontal: 20, paddingBottom: 14 },
    displayName: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 4 },
    bioText: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
    actionRow: {
        flexDirection: 'row', paddingHorizontal: 20, paddingBottom: 16, gap: 10,
    },
    followBtn: {
        flex: 1, backgroundColor: COLORS.primary, borderRadius: 10,
        paddingVertical: 10, alignItems: 'center',
        shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.3, shadowRadius: 6, elevation: 4,
    },
    followBtnActive: {
        backgroundColor: COLORS.surface, borderWidth: 1.5, borderColor: COLORS.border,
        shadowOpacity: 0,
    },
    followBtnText: { color: '#fff', fontWeight: '700', fontSize: 14 },
    followBtnTextActive: { color: COLORS.textPrimary },
    msgBtn: {
        flex: 1, backgroundColor: COLORS.surface, borderRadius: 10,
        paddingVertical: 10, alignItems: 'center',
        borderWidth: 1.5, borderColor: COLORS.border,
    },
    msgBtnText: { color: COLORS.textPrimary, fontWeight: '600', fontSize: 14 },
    feedTabRow: {
        flexDirection: 'row', borderTopWidth: 1, borderTopColor: COLORS.border,
        borderBottomWidth: 1, borderBottomColor: COLORS.border, backgroundColor: COLORS.surface
    },
    feedTabBtn: {
        flex: 1, paddingVertical: 12, alignItems: 'center',
    },
    feedTabBtnActive: { borderBottomWidth: 2.5, borderBottomColor: COLORS.primary },
    feedTabText: { fontSize: 14, fontWeight: '600', color: COLORS.textLight },
    feedTabTextActive: { color: COLORS.primary, fontWeight: '800' },
    folderListContainer: { paddingVertical: 8 },
    folderItem: {
        flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12,
        borderBottomWidth: 1, borderBottomColor: COLORS.background
    },
    folderIconWrap: { width: 50, height: 50, borderRadius: 25, backgroundColor: COLORS.background, alignItems: 'center', justifyContent: 'center' },
    folderName: { fontSize: 15, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 4 },
    folderCount: { fontSize: 12, color: COLORS.textSecondary },
});

const gridStyles = StyleSheet.create({
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
    tile: { width: TILE, height: TILE, alignItems: 'center', justifyContent: 'center', position: 'relative' },
    overlay: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 6, paddingVertical: 6, backgroundColor: 'rgba(0,0,0,0.3)', borderBottomLeftRadius: 4, borderBottomRightRadius: 4 },
    overlayUser: { fontSize: 11, fontWeight: '800', color: '#fff', marginBottom: 2, textShadowColor: 'rgba(0,0,0,0.3)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
    overlayText: { fontSize: 10, color: '#eee', fontWeight: '600' },
});

import React, { useState, useEffect } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity,
    FlatList, Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../../constants/colors';

// ⚠️ [DEV ONLY] 더미 데이터 — 빈 배열로 초기화
const DUMMY_USERS = [];

const FOLLOWING = [];
const FOLLOWERS = [];

const TABS = ['팔로잉', '팔로워'];

function UserCard({ user, onPress, onToggleFollow, readOnly }) {
    const [following, setFollowing] = useState(user.isFollowing);
    return (
        <TouchableOpacity style={styles.userCard} onPress={() => onPress(user)} activeOpacity={0.88}>
            <View style={[styles.avatar, { backgroundColor: user.avatarColor }]}>
                <Text style={{ fontSize: 22 }}>😊</Text>
            </View>
            <View style={styles.userInfo}>
                <Text style={styles.username}>{user.username}</Text>
                <Text style={styles.name}>{user.name}</Text>
                <Text style={styles.bio} numberOfLines={1}>{user.bio}</Text>
            </View>
            <View style={styles.statsCol}>
                <Text style={styles.statNum}>{user.followers.toLocaleString()}</Text>
                <Text style={styles.statLabel}>팔로워</Text>
            </View>
            {!readOnly && (
                <TouchableOpacity
                    style={[styles.followBtn, following && styles.followBtnActive]}
                    onPress={() => {
                        setFollowing(v => !v);
                        onToggleFollow?.(user.id, !following);
                    }}
                    activeOpacity={0.8}
                >
                    <Text style={[styles.followBtnText, following && { color: COLORS.primary }]}>
                        {following ? '팔로잉' : '팔로우'}
                    </Text>
                </TouchableOpacity>
            )}
        </TouchableOpacity>
    );
}

export default function FollowScreen({ navigation, route }) {
    const insets = useSafeAreaInsets();
    const { username = 'me', initialTab = 0, readOnly = false } = route.params ?? {};
    const [activeTab, setActiveTab] = useState(initialTab);

    // props 변경 시 탭 업데이트 (ex. 네비게이션으로 다시 들어올 때)
    useEffect(() => {
        if (route.params?.initialTab !== undefined) {
            setActiveTab(route.params.initialTab);
        }
    }, [route.params?.initialTab]);

    const data = activeTab === 0 ? FOLLOWING : FOLLOWERS;
    const title = username === 'me' ? '팔로우 관리' : `${username}님의 팔로우`;

    return (
        <View style={[styles.container, { paddingTop: insets.top }]}>
            {/* 헤더 */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
                    <Text style={styles.backText}>← 뒤로</Text>
                </TouchableOpacity>
                <Text style={styles.headerTitle}>{title}</Text>
                <View style={{ width: 60 }} />
            </View>

            {/* 탭 */}
            <View style={styles.tabRow}>
                {TABS.map((tab, idx) => (
                    <TouchableOpacity
                        key={tab}
                        style={[styles.tabItem, activeTab === idx && styles.tabItemActive]}
                        onPress={() => setActiveTab(idx)}
                        activeOpacity={0.8}
                    >
                        <Text style={[styles.tabLabel, activeTab === idx && styles.tabLabelActive]}>
                            {tab} · {idx === 0 ? FOLLOWING.length : FOLLOWERS.length}
                        </Text>
                    </TouchableOpacity>
                ))}
            </View>

            {/* 사용자 목록 */}
            <FlatList
                data={data}
                keyExtractor={u => u.id}
                contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 24 }}
                ItemSeparatorComponent={() => <View style={{ height: 1, backgroundColor: COLORS.border }} />}
                renderItem={({ item }) => (
                    <UserCard
                        user={item}
                        onPress={(u) => navigation.navigate('UserFeed', { username: u.username })}
                        onToggleFollow={() => { }}
                        readOnly={readOnly}
                    />
                )}
                ListEmptyComponent={
                    <View style={styles.emptyWrap}>
                        <Text style={{ fontSize: 40, marginBottom: 12 }}>
                            {activeTab === 0 ? '👤' : '👥'}
                        </Text>
                        <Text style={styles.emptyText}>
                            {activeTab === 0 ? '팔로잉하는 사람이 없어요' : '팔로워가 없어요'}
                        </Text>
                        <Text style={styles.emptyDesc}>커뮤니티에서 마음에 드는 유저를 팔로우해보세요!</Text>
                    </View>
                }
            />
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
    tabRow: {
        flexDirection: 'row', backgroundColor: COLORS.surface,
        borderBottomWidth: 1, borderBottomColor: COLORS.border,
    },
    tabItem: {
        flex: 1, paddingVertical: 14, alignItems: 'center',
        borderBottomWidth: 2.5, borderBottomColor: 'transparent',
    },
    tabItemActive: { borderBottomColor: COLORS.primary },
    tabLabel: { fontSize: 14, fontWeight: '600', color: COLORS.textSecondary },
    tabLabelActive: { color: COLORS.primary, fontWeight: '800' },
    userCard: {
        flexDirection: 'row', alignItems: 'center',
        paddingVertical: 14, gap: 12,
    },
    avatar: {
        width: 52, height: 52, borderRadius: 26,
        alignItems: 'center', justifyContent: 'center',
    },
    userInfo: { flex: 1 },
    username: { fontSize: 14, fontWeight: '700', color: COLORS.textPrimary },
    name: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
    bio: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
    statsCol: { alignItems: 'center', marginRight: 8 },
    statNum: { fontSize: 13, fontWeight: '700', color: COLORS.textPrimary },
    statLabel: { fontSize: 10, color: COLORS.textSecondary },
    followBtn: {
        borderWidth: 1.5, borderColor: COLORS.primary,
        borderRadius: 20, paddingHorizontal: 14, paddingVertical: 6,
        backgroundColor: COLORS.primary,
    },
    followBtnActive: { backgroundColor: 'transparent' },
    followBtnText: { fontSize: 12, fontWeight: '700', color: '#fff' },
    emptyWrap: { alignItems: 'center', paddingTop: 60, gap: 8 },
    emptyText: { fontSize: 16, fontWeight: '700', color: COLORS.textPrimary },
    emptyDesc: { fontSize: 13, color: COLORS.textSecondary, textAlign: 'center' },
});

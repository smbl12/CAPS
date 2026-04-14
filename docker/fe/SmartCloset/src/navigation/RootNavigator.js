import React, { useEffect, useRef } from 'react';
import { createStackNavigator } from '@react-navigation/stack';
import { useNavigation } from '@react-navigation/native';
import BottomTabNavigator from './BottomTabNavigator';
import LoginScreen from '../screens/Auth/LoginScreen';
import SignupScreen from '../screens/Auth/SignupScreen';
import PostDetailScreen from '../screens/Community/PostDetailScreen';
import WritePostScreen from '../screens/Community/WritePostScreen';
import DrawerMenu from '../components/DrawerMenu';
import FollowScreen from '../screens/Social/FollowScreen';
import UserFeedScreen from '../screens/Social/UserFeedScreen';
import CommunityManageScreen from '../screens/Social/CommunityManageScreen';
import CalendarScreen from '../screens/Calendar/CalendarScreen';
import ClosetStatsScreen from '../screens/Stats/ClosetStatsScreen';
import AddClothDetailScreen from '../screens/Closet/AddClothDetailScreen';
import { useMenu } from '../context/MenuContext';

import MessageScreen from '../screens/Social/MessageScreen';

const Stack = createStackNavigator();

// navigation 참조를 MenuContext에 등록하는 내부 컴포넌트
function NavigationRegistrar() {
    const navigation = useNavigation();
    const { setNavigator } = useMenu();
    useEffect(() => {
        setNavigator(navigation);
    }, [navigation, setNavigator]);
    return null;
}

export default function RootNavigator() {
    return (
        <>
            <Stack.Navigator screenOptions={{ headerShown: false }}>
                <Stack.Screen name="MainTabs" component={BottomTabNavigator} />
                <Stack.Screen name="Login" component={LoginScreen}
                    options={{ presentation: 'modal', animationEnabled: true }} />
                <Stack.Screen name="Signup" component={SignupScreen}
                    options={{ presentation: 'modal', animationEnabled: true }} />
                <Stack.Screen name="PostDetail" component={PostDetailScreen} />
                <Stack.Screen name="WritePost" component={WritePostScreen}
                    options={{ presentation: 'modal', animationEnabled: true }} />
                <Stack.Screen name="FollowScreen" component={FollowScreen} />
                <Stack.Screen name="UserFeed" component={UserFeedScreen} />
                <Stack.Screen name="CommunityManage" component={CommunityManageScreen} />
                <Stack.Screen name="CalendarScreen" component={CalendarScreen} />
                <Stack.Screen name="StatsScreen" component={ClosetStatsScreen} />
                <Stack.Screen name="AddClothDetail" component={AddClothDetailScreen} />
                <Stack.Screen name="Message" component={MessageScreen} />
            </Stack.Navigator>
            {/* NavigationRegistrar: MenuContext에 navigation 참조 등록 */}
            <NavigationRegistrar />
            {/* 드로어 메뉴: 전체 화면 위에 오버레이 */}
            <DrawerMenu />
        </>
    );
}

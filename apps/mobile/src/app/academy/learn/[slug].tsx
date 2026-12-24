import { router, useLocalSearchParams, type Href } from 'expo-router';
import { View } from 'react-native';

import { getLesson, type Lesson, type LessonContent } from '@/domain/academy/lessons';
import { lessonAfter } from '@/domain/academy/progress';
import { usePremium, usePro } from '@/features/academy/hooks';
import { LessonBlocks } from '@/features/academy/LessonBlocks';
import { PremiumState } from '@/features/academy/PremiumState';
import { ProLock } from '@/features/academy/ProLock';
import { Quiz } from '@/features/academy/Quiz';
import { AcButton, AcScreen, AcText } from '@/features/academy/ui';

export default function LessonScreen() {
  const { slug } = useLocalSearchParams<{ slug?: string }>();
  const lesson = getLesson(String(slug ?? ''));
  const { pro } = usePro();
  if (!lesson) {
    return (
      <AcScreen title="الدرس مش موجود">
        <AcButton label="كل الدروس" onPress={() => router.replace('/academy/learn' as Href)} />
      </AcScreen>
    );
  }
  return (
    <AcScreen title={lesson.title} intro={lesson.summary}>
      {lesson.pro && !pro ? (
        <ProLock text="الدرس ده من دروس القرارات المتقدمة لمشتركين برو." />
      ) : lesson.pro ? (
        <PremiumLesson lesson={lesson} pro={pro} />
      ) : (
        <LessonBody lesson={lesson} pro={pro} />
      )}
    </AcScreen>
  );
}

function PremiumLesson({ lesson, pro }: { lesson: Lesson; pro: boolean }) {
  const content = usePremium<LessonContent>('lesson', lesson.slug, pro);
  if (!content.data) return <PremiumState failed={content.isError} onRetry={() => void content.refetch()} />;
  return <LessonBody lesson={{ ...lesson, ...content.data }} pro={pro} />;
}

function LessonBody({ lesson, pro }: { lesson: Lesson; pro: boolean }) {
  return (
    <>
      <LessonBlocks blocks={lesson.blocks} />
      <View style={{ gap: 14 }}>
        <AcText face="display" size={28} header>اختبر نفسك</AcText>
        <Quiz key={lesson.slug} lesson={lesson} next={lessonAfter(lesson.slug, pro)} />
      </View>
    </>
  );
}

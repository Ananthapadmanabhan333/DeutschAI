import { cefrLevels } from "@deutschai/design-tokens";
import {
  goalChoices,
  exams,
  explanationLanguages,
  findRoute,
  learnerRoutes,
  suggestedTarget,
} from "@deutschai/domain";
import { View } from "react-native";

import { ChoiceGroup, ChoiceItem } from "@/components/ui/choice";
import { LevelLadder } from "@/components/ui/level-ladder";
import { Text } from "@/components/ui/text";
import { TextField } from "@/components/ui/text-field";

import type { ProfileForm } from "./use-profile-form";

function FieldError({ message }: { message?: string }) {
  return message ? (
    <Text variant="caption" accessibilityRole="alert" className="text-sm text-destructive">
      {message}
    </Text>
  ) : null;
}

export function RouteSection({ form }: { form: ProfileForm }) {
  const { values, set, errors } = form;
  const selected = findRoute(values.route);
  return (
    <View className="gap-3">
      <ChoiceGroup label="Why are you learning German?">
        {learnerRoutes.map((route) => (
          <ChoiceItem
            key={route.id}
            title={route.label}
            description={route.summary}
            aside={route.level ?? undefined}
            selected={values.route === route.id}
            onSelect={() => {
              set("route", route.id);
              if (!values.target_level) set("target_level", suggestedTarget(route.id));
            }}
          />
        ))}
      </ChoiceGroup>
      {selected && <Text variant="muted">{selected.note}</Text>}
      <FieldError message={errors.route} />
    </View>
  );
}

const CURRENT = ["none", ...cefrLevels.slice(0, 5)] as const;

export function LevelSection({ form }: { form: ProfileForm }) {
  const { values, set, errors } = form;
  return (
    <View className="gap-6">
      <View className="gap-2">
        <Text variant="label">Your German now</Text>
        <Text variant="muted">
          If you have a certificate, choose its level. Otherwise, your best guess.
        </Text>
        <ChoiceGroup label="Your German now" className="flex-row flex-wrap">
          {CURRENT.map((level) => (
            <ChoiceItem
              key={level}
              title={level === "none" ? "New" : level}
              selected={values.current_level === level}
              onSelect={() => set("current_level", level)}
              className="min-w-[30%] flex-1"
            />
          ))}
        </ChoiceGroup>
      </View>
      <View className="gap-2">
        <Text variant="label">Level you need</Text>
        <ChoiceGroup label="Level you need" className="flex-row flex-wrap">
          {cefrLevels.map((level) => (
            <ChoiceItem
              key={level}
              title={level}
              selected={values.target_level === level}
              onSelect={() => set("target_level", level)}
              className="min-w-[30%] flex-1"
            />
          ))}
        </ChoiceGroup>
        <FieldError message={errors.target_level} />
      </View>
      <LevelLadder
        current={values.current_level === "none" ? null : values.current_level}
        target={values.target_level || null}
      />
    </View>
  );
}

export function ExamSection({ form }: { form: ProfileForm }) {
  const { values, set, errors } = form;
  return (
    <View className="gap-6">
      <View className="gap-2">
        <Text variant="label">Exam</Text>
        <ChoiceGroup label="Exam">
          <ChoiceItem
            title="Not decided yet"
            selected={!values.target_exam}
            onSelect={() => set("target_exam", "")}
          />
          {exams.map((exam) => (
            <ChoiceItem
              key={exam.id}
              title={exam.label}
              selected={values.target_exam === exam.id}
              onSelect={() => set("target_exam", exam.id)}
            />
          ))}
        </ChoiceGroup>
        <Text variant="muted">Check which exams your German mission or authority accepts.</Text>
      </View>
      <TextField
        label="Exam date"
        hint="Optional. Year, month and day, for example 2027-03-15."
        placeholder="YYYY-MM-DD"
        value={values.exam_date}
        onChangeText={(text) => set("exam_date", text.trim())}
        error={errors.exam_date}
        keyboardType="numbers-and-punctuation"
        autoCorrect={false}
        maxLength={10}
      />
    </View>
  );
}

export function PreferencesSection({ form }: { form: ProfileForm }) {
  const { values, set, errors } = form;
  return (
    <View className="gap-6">
      <TextField
        label="What should we call you?"
        hint="Optional. Shown only to you."
        value={values.display_name}
        onChangeText={(text) => set("display_name", text)}
        error={errors.display_name}
        autoComplete="given-name"
        maxLength={80}
      />
      <View className="gap-2">
        <Text variant="label">Explain grammar in</Text>
        <ChoiceGroup label="Explain grammar in">
          {explanationLanguages.map((language) => (
            <ChoiceItem
              key={language.id}
              title={language.native}
              description={language.id === "en" ? undefined : language.label}
              selected={values.explanation_language === language.id}
              onSelect={() => set("explanation_language", language.id)}
            />
          ))}
        </ChoiceGroup>
      </View>
      <View className="gap-2">
        <Text variant="label">Daily practice</Text>
        <ChoiceGroup label="Daily practice" className="flex-row flex-wrap">
          {goalChoices(Number(values.daily_goal_minutes)).map((minutes) => (
            <ChoiceItem
              key={minutes}
              title={`${minutes} min`}
              selected={Number(values.daily_goal_minutes) === minutes}
              onSelect={() => set("daily_goal_minutes", minutes)}
              className="min-w-[30%] flex-1"
            />
          ))}
        </ChoiceGroup>
      </View>
    </View>
  );
}

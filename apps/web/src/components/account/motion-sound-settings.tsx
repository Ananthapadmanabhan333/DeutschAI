"use client";

import { ChoiceCard } from "@/components/profile/choice-card";
import { RadioGroup } from "@deutschai/ui/radio-group";
import { useMounted } from "@deutschai/ui/theme-toggle";
import {
  usePreference,
  type ScenePreference,
  type SoundPreference,
} from "@/lib/device-preferences";
import { playCue } from "@/lib/feedback";

const sceneOptions: { value: ScenePreference; title: string; description: string }[] = [
  { value: "auto", title: "Automatic", description: "Chosen to suit this device." },
  { value: "high", title: "Full detail", description: "Shadows and the sharpest picture." },
  { value: "medium", title: "Balanced", description: "Fewer details, smooth on most laptops." },
  { value: "low", title: "Light", description: "For older phones and saving battery." },
  { value: "off", title: "Off", description: "Pictures instead of 3D scenes." },
];

const soundOptions: { value: SoundPreference; title: string; description: string }[] = [
  { value: "off", title: "Off", description: "No sounds." },
  {
    value: "on",
    title: "On",
    description: "Short tones for correct answers, XP and level-ups.",
  },
];

/**
 * 3D detail and sound effects. Both are saved on this device only, because a phone and a
 * desktop can reasonably differ. Turning sound on plays one tone so the learner hears it.
 */
export function MotionSoundSettings() {
  const mounted = useMounted();
  const [scene, setScene] = usePreference("sceneQuality");
  const [sound, setSound] = usePreference("sound");
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <h3 id="scene-quality-label" className="font-medium">
          3D scenes
        </h3>
        <RadioGroup
          aria-labelledby="scene-quality-label"
          value={mounted ? scene : undefined}
          onValueChange={(value) => setScene(value as ScenePreference)}
          className="grid grid-cols-1 gap-2 sm:grid-cols-2"
        >
          {sceneOptions.map((option) => (
            <ChoiceCard
              key={option.value}
              id={`scene-${option.value}`}
              value={option.value}
              title={option.title}
              description={option.description}
              selected={mounted && scene === option.value}
            />
          ))}
        </RadioGroup>
      </div>
      <div className="space-y-3">
        <h3 id="sound-label" className="font-medium">
          Sound effects
        </h3>
        <RadioGroup
          aria-labelledby="sound-label"
          value={mounted ? sound : undefined}
          onValueChange={(value) => {
            setSound(value as SoundPreference);
            if (value === "on") playCue("correct");
          }}
          className="grid max-w-lg grid-cols-1 gap-2 sm:grid-cols-2"
        >
          {soundOptions.map((option) => (
            <ChoiceCard
              key={option.value}
              id={`sound-${option.value}`}
              value={option.value}
              title={option.title}
              description={option.description}
              selected={mounted && sound === option.value}
            />
          ))}
        </RadioGroup>
      </div>
      <p className="text-sm text-muted-foreground">
        Saved on this device only. If your device asks for reduced motion, decorative scenes stay as
        pictures whatever you choose here.
      </p>
    </div>
  );
}

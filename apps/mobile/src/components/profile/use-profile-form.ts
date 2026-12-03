import { profileSchema, type ProfileValues } from "@deutschai/domain";
import { useCallback, useState } from "react";

export type ProfileErrors = Partial<Record<keyof ProfileValues, string>>;

/** Profile form state, validated with the same rules as the web app (@deutschai/domain). */
export function useProfileForm(initial: ProfileValues) {
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<ProfileErrors>({});

  const set = useCallback(<K extends keyof ProfileValues>(key: K, value: ProfileValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  }, []);

  /** Validates the given fields (or all) and shows their first error. */
  const validate = useCallback(
    (fields?: (keyof ProfileValues)[]) => {
      const result = profileSchema.safeParse(values);
      if (result.success) {
        setErrors({});
        return true;
      }
      const found: ProfileErrors = {};
      for (const issue of result.error.issues) {
        const key = issue.path[0] as keyof ProfileValues;
        if (!fields || fields.includes(key)) found[key] ??= issue.message;
      }
      setErrors(found);
      return Object.keys(found).length === 0;
    },
    [values],
  );

  const dirty = JSON.stringify(values) !== JSON.stringify(initial);
  return { values, set, errors, validate, dirty };
}

export type ProfileForm = ReturnType<typeof useProfileForm>;

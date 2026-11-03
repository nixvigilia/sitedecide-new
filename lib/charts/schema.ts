import { z } from "zod";

export const chartSpecSchema = z
  .object({
    title: z.string().trim().min(2).max(80),
    kind: z.enum(["bar", "line"]),
    categories: z.array(z.string().trim().min(1).max(40)).min(2).max(12),
    series: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(40),
          values: z.array(z.number().finite()).min(2).max(12),
        }),
      )
      .min(1)
      .max(4),
    unit: z.string().trim().max(20).optional(),
  })
  .superRefine((chart, ctx) => {
    chart.series.forEach((series, index) => {
      if (series.values.length !== chart.categories.length) {
        ctx.addIssue({
          code: "custom",
          message: "Each series must have one value per category.",
          path: ["series", index, "values"],
        });
      }
    });
  });

export type ChartSpec = z.infer<typeof chartSpecSchema>;

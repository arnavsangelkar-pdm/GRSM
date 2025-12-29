export type SectionToggles = {
  include_exposure_snapshot: boolean;
  include_liability_pressure_points: boolean;
  include_procedural_risk_map: boolean;
  include_opposing_counsel: boolean;
  include_venue_jury: boolean;
};

export const defaultSectionToggles: SectionToggles = {
  include_exposure_snapshot: true,
  include_liability_pressure_points: true,
  include_procedural_risk_map: true,
  include_opposing_counsel: true,
  include_venue_jury: true,
};


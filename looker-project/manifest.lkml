project_name: "job_application_analytics"

constant: CONNECTION_NAME {
  value: "job_tracker_d1"
  export: override_optional
}

constant: VIS_GRID_URL {
  value: "/explore/job_analytics/applications?fields=applications.application_date,applications.company_name,applications.job_title,applications.platform,applications.status,applications.final_ats_score"
}

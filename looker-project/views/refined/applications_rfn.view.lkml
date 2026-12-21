include: "/views/raw/applications.view.lkml"

view: +applications {

  # --- Normalized Dimensions ---
  dimension: platform_clean {
    type: string
    sql: COALESCE(NULLIF(TRIM(${platform}), ''), 'Other / Direct') ;;
    description: "Normalized job platform with fallback for empty values."
  }

  dimension: portal_category_clean {
    type: string
    sql: COALESCE(NULLIF(TRIM(${portal_category}), ''), 'Uncategorized') ;;
    description: "Normalized portal category (Indian Job vs International Job)."
  }

  # --- Measures ---
  measure: total_applications {
    type: count
    drill_fields: [detail_fields*]
    description: "Total number of job applications submitted."
  }

  measure: interview_count {
    type: count
    filters: [status: "Interview"]
    drill_fields: [detail_fields*]
    description: "Applications that reached Interview / HR screening stage."
  }

  measure: rejected_count {
    type: count
    filters: [status: "Rejected"]
    drill_fields: [detail_fields*]
    description: "Applications marked Rejected."
  }

  measure: pending_action_count {
    type: count
    filters: [status: "External Portal Pending"]
    drill_fields: [detail_fields*]
    description: "Applications awaiting external portal completion."
  }

  measure: interview_rate {
    type: number
    value_format_name: percent_1
    sql: 1.0 * ${interview_count} / NULLIF(${total_applications}, 0) ;;
    description: "Percentage of applications that converted to Interview."
  }

  measure: avg_final_ats_score {
    type: average
    value_format_name: decimal_1
    sql: NULLIF(${final_ats_score}, 0) ;;
    description: "Average non-zero final ATS match score."
  }

  # --- Sets ---
  set: detail_fields {
    fields: [
      application_date,
      company_name,
      job_title,
      platform_clean,
      portal_category_clean,
      status,
      location,
      final_ats_score,
      recruiter_email,
      notes
    ]
  }
}

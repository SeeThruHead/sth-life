Feature: Targets
  A target says how much a category needs: so much a week or a month, so much by a date, or a balance to
  keep. The inspector shows what is still needed until enough is assigned, then shows it funded.

  Background:
    Given I have a budget
    And I add the account "Chequing" with a balance of "3000.00"
    And I add the category group "Bills"
    And I add the category "Rent" to "Bills"
    And I add the category "Groceries" to "Bills"
    And I add the category "Trip" to "Bills"
    And I add the category "Cushion" to "Bills"

  Scenario: A monthly target needs money until it is funded
    When I set a "Monthly" target of "1200.00" on "Rent"
    Then "Rent" still needs "$1,200.00"
    And the server stores the phone's "v1.TargetSet"
    When I assign "1200.00" to "Rent"
    Then "Rent" is "100%" funded

  Scenario: Weekly, yearly and balance targets can be set too
    When I set a "Weekly" target of "50.00" on "Groceries"
    Then "Groceries" has a target
    When I set a "Yearly" target of "600.00" on "Trip"
    Then "Trip" has a target
    When I set a "Custom" target of "1000.00" on "Cushion"
    Then "Cushion" has a target
